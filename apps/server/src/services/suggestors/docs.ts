import { parse } from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import { createTwoFilesPatch } from 'diff';
import {
  Suggestion,
  DocArtifact,
  SuggestorResult,
  createSuggestion,
  createArtifact,
  generateSummary,
} from './types';

// Types for documentation analysis
export interface DocumentationResult {
  filePath: string;
  language: SupportedLanguage;
  analysisTimestamp: Date;
  functions: FunctionAnalysis[];
  classes: ClassAnalysis[];
  variables: VariableAnalysis[];
  coverageScore: number;
  suggestions: DocSuggestion[];
  diffs: string[];
}

export interface FunctionAnalysis {
  name: string;
  type: 'function' | 'method' | 'arrow' | 'async';
  line: number;
  column: number;
  parameters: ParameterInfo[];
  returnType: TypeInfo;
  isAsync: boolean;
  isExported: boolean;
  hasDocumentation: boolean;
  complexity: number;
  suggestedDoc: string;
}

export interface ClassAnalysis {
  name: string;
  line: number;
  column: number;
  methods: FunctionAnalysis[];
  properties: PropertyInfo[];
  isExported: boolean;
  hasDocumentation: boolean;
  suggestedDoc: string;
}

export interface VariableAnalysis {
  name: string;
  type: 'const' | 'let' | 'var';
  line: number;
  column: number;
  inferredType: TypeInfo;
  isExported: boolean;
  hasDocumentation: boolean;
  suggestedDoc: string;
}

export interface ParameterInfo {
  name: string;
  type: TypeInfo;
  isOptional: boolean;
  hasDefault: boolean;
  defaultValue?: string | undefined;
  description?: string;
}

export interface PropertyInfo {
  name: string;
  type: TypeInfo;
  isPrivate: boolean;
  isStatic: boolean;
  hasDocumentation: boolean;
}

export interface TypeInfo {
  type: string;
  confidence: number;
  isUnion: boolean;
  unionTypes?: string[];
  isArray: boolean;
  arrayElementType?: string;
  isGeneric: boolean;
  genericTypes?: string[];
}

export interface DocSuggestion {
  type:
    | 'missing-jsdoc'
    | 'incomplete-jsdoc'
    | 'type-annotation'
    | 'example-needed';
  priority: 'low' | 'medium' | 'high';
  target: string;
  line: number;
  description: string;
  suggestedFix: string;
}

export type SupportedLanguage = 'javascript' | 'typescript' | 'python';

// Main export function
export function generateJsDocOrDocstring(
  filePath: string,
  code: string,
  language: SupportedLanguage
): SuggestorResult {
  try {
    if (language === 'python') {
      return generatePythonDocstringsResult(filePath, code);
    } else {
      return generateJavaScriptDocsResult(filePath, code, language);
    }
  } catch (error) {
    console.error('Error generating documentation:', error);
    return {
      suggestions: [],
      artifacts: [],
      summary: `Failed to generate documentation: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

function parseJavaScriptCode(
  code: string,
  language: SupportedLanguage
): t.File {
  const isTypeScript = language === 'typescript';

  return parse(code, {
    sourceType: 'module',
    allowImportExportEverywhere: true,
    allowReturnOutsideFunction: true,
    plugins: [
      'jsx',
      'typescript',
      'decorators-legacy',
      'classProperties',
      'objectRestSpread',
      'asyncGenerators',
      'functionBind',
      'exportDefaultFrom',
      'exportNamespaceFrom',
      'dynamicImport',
      'nullishCoalescingOperator',
      'optionalChaining',
      ...(isTypeScript ? ['typescript' as const] : []),
    ],
  });
}

function analyzeFunctions(ast: t.File, code: string): FunctionAnalysis[] {
  const functions: FunctionAnalysis[] = [];
  const lines = code.split('\n');

  traverse(ast, {
    FunctionDeclaration(path) {
      const func = path.node;
      const analysis = createFunctionAnalysis(func, path, lines, 'function');
      functions.push(analysis);
    },

    FunctionExpression(path) {
      const func = path.node;
      const analysis = createFunctionAnalysis(func, path, lines, 'function');
      functions.push(analysis);
    },

    ArrowFunctionExpression(path) {
      const func = path.node;
      const analysis = createFunctionAnalysis(func, path, lines, 'arrow');
      functions.push(analysis);
    },

    ClassMethod(path) {
      const method = path.node;
      const analysis = createFunctionAnalysis(method, path, lines, 'method');
      functions.push(analysis);
    },
  });

  return functions;
}

function analyzeClasses(ast: t.File, code: string): ClassAnalysis[] {
  const classes: ClassAnalysis[] = [];
  const lines = code.split('\n');

  traverse(ast, {
    ClassDeclaration(path) {
      const classNode = path.node;
      const name = classNode.id?.name || 'AnonymousClass';
      const line = classNode.loc?.start.line || 0;
      const column = classNode.loc?.start.column || 0;

      // Check if class has documentation
      const hasDocumentation = hasJSDocComment(path, lines);

      // Analyze methods and properties
      const methods: FunctionAnalysis[] = [];
      const properties: PropertyInfo[] = [];

      classNode.body.body.forEach((member) => {
        if (t.isClassMethod(member)) {
          // Methods are analyzed in analyzeFunctions
        } else if (t.isClassProperty(member) && t.isIdentifier(member.key)) {
          properties.push({
            name: member.key.name,
            type: inferTypeFromNode(member.value),
            isPrivate: member.key.name.startsWith('_'),
            isStatic: member.static || false,
            hasDocumentation: false, // TODO: Check for property documentation
          });
        }
      });

      classes.push({
        name,
        line,
        column,
        methods,
        properties,
        isExported: isExportedDeclaration(path),
        hasDocumentation,
        suggestedDoc: generateClassJSDoc(name, properties, methods),
      });
    },
  });

  return classes;
}

function analyzeVariables(ast: t.File, code: string): VariableAnalysis[] {
  const variables: VariableAnalysis[] = [];
  const lines = code.split('\n');

  traverse(ast, {
    VariableDeclaration(path) {
      const declaration = path.node;

      declaration.declarations.forEach((declarator) => {
        if (t.isIdentifier(declarator.id)) {
          const name = declarator.id.name;
          const line = declarator.loc?.start.line || 0;
          const column = declarator.loc?.start.column || 0;
          const inferredType = inferTypeFromNode(declarator.init);
          const hasDocumentation = hasJSDocComment(path, lines);

          variables.push({
            name,
            type: declaration.kind as 'const' | 'let' | 'var',
            line,
            column,
            inferredType,
            isExported: isExportedDeclaration(path),
            hasDocumentation,
            suggestedDoc: generateVariableJSDoc(
              name,
              inferredType,
              declaration.kind
            ),
          });
        }
      });
    },
  });

  return variables;
}

function createFunctionAnalysis(
  func: t.Function | t.ClassMethod,
  path: any,
  lines: string[],
  type: 'function' | 'method' | 'arrow' | 'async'
): FunctionAnalysis {
  const name = getFunctionName(func);
  const line = func.loc?.start.line || 0;
  const column = func.loc?.start.column || 0;
  const parameters = analyzeFunctionParameters(func);
  const returnType = inferReturnType(func);
  const isAsync = func.async || false;
  const isExported = isExportedDeclaration(path);
  const hasDocumentation = hasJSDocComment(path, lines);
  const complexity = estimateFunctionComplexity(func);

  return {
    name,
    type: isAsync ? 'async' : type,
    line,
    column,
    parameters,
    returnType,
    isAsync,
    isExported,
    hasDocumentation,
    complexity,
    suggestedDoc: generateFunctionJSDoc(name, parameters, returnType, isAsync),
  };
}

function getFunctionName(func: t.Function | t.ClassMethod): string {
  if (t.isClassMethod(func) && t.isIdentifier(func.key)) {
    return func.key.name;
  }
  if (t.isFunctionDeclaration(func) && func.id) {
    return func.id.name;
  }
  return 'anonymous';
}

function analyzeFunctionParameters(
  func: t.Function | t.ClassMethod
): ParameterInfo[] {
  return func.params.map((param) => {
    if (t.isIdentifier(param)) {
      return {
        name: param.name,
        type: inferTypeFromTypeAnnotation(
          param.typeAnnotation &&
            (t.isTSTypeAnnotation(param.typeAnnotation) ||
              t.isTypeAnnotation(param.typeAnnotation))
            ? param.typeAnnotation
            : null
        ),
        isOptional: false,
        hasDefault: false,
      };
    } else if (t.isAssignmentPattern(param) && t.isIdentifier(param.left)) {
      return {
        name: param.left.name,
        type: inferTypeFromNode(param.right),
        isOptional: true,
        hasDefault: true,
        defaultValue: getDefaultValueString(param.right),
      };
    } else if (t.isRestElement(param) && t.isIdentifier(param.argument)) {
      return {
        name: param.argument.name,
        type: {
          type: 'Array',
          confidence: 0.9,
          isUnion: false,
          isArray: true,
          isGeneric: false,
        },
        isOptional: true,
        hasDefault: false,
      };
    }

    return {
      name: 'unknown',
      type: {
        type: 'any',
        confidence: 0.1,
        isUnion: false,
        isArray: false,
        isGeneric: false,
      },
      isOptional: false,
      hasDefault: false,
    };
  });
}

function inferReturnType(func: t.Function | t.ClassMethod): TypeInfo {
  // If TypeScript and has return type annotation
  if (func.returnType) {
    return inferTypeFromTypeAnnotation(func.returnType as t.TSTypeAnnotation);
  }

  // Analyze return statements with simple AST walking
  let returnType: TypeInfo = {
    type: 'void',
    confidence: 0.5,
    isUnion: false,
    isArray: false,
    isGeneric: false,
  };

  // Simple AST walking without traverse for return statements
  const walkNode = (node: any): void => {
    if (!node || typeof node !== 'object') return;

    if (t.isReturnStatement(node) && node.argument) {
      const inferredType = inferTypeFromNode(node.argument);
      if (inferredType.confidence > returnType.confidence) {
        returnType = inferredType;
      }
    }

    // Walk child nodes
    Object.values(node).forEach((child) => {
      if (Array.isArray(child)) {
        child.forEach(walkNode);
      } else if (child && typeof child === 'object') {
        walkNode(child);
      }
    });
  };

  walkNode(func.body);
  return returnType;
}

function inferTypeFromNode(node: t.Node | null | undefined): TypeInfo {
  if (!node) {
    return {
      type: 'void',
      confidence: 0.3,
      isUnion: false,
      isArray: false,
      isGeneric: false,
    };
  }

  if (t.isStringLiteral(node)) {
    return {
      type: 'string',
      confidence: 1.0,
      isUnion: false,
      isArray: false,
      isGeneric: false,
    };
  }

  if (t.isNumericLiteral(node)) {
    return {
      type: 'number',
      confidence: 1.0,
      isUnion: false,
      isArray: false,
      isGeneric: false,
    };
  }

  if (t.isBooleanLiteral(node)) {
    return {
      type: 'boolean',
      confidence: 1.0,
      isUnion: false,
      isArray: false,
      isGeneric: false,
    };
  }

  if (t.isArrayExpression(node)) {
    const elementType =
      node.elements.length > 0
        ? inferTypeFromNode(node.elements[0] as t.Node)
        : {
            type: 'any',
            confidence: 0.3,
            isUnion: false,
            isArray: false,
            isGeneric: false,
          };

    return {
      type: 'Array',
      confidence: 0.9,
      isUnion: false,
      isArray: true,
      isGeneric: false,
      arrayElementType: elementType.type,
    };
  }

  if (t.isObjectExpression(node)) {
    return {
      type: 'object',
      confidence: 0.8,
      isUnion: false,
      isArray: false,
      isGeneric: false,
    };
  }

  if (t.isFunctionExpression(node) || t.isArrowFunctionExpression(node)) {
    return {
      type: 'Function',
      confidence: 0.9,
      isUnion: false,
      isArray: false,
      isGeneric: false,
    };
  }

  return {
    type: 'any',
    confidence: 0.3,
    isUnion: false,
    isArray: false,
    isGeneric: false,
  };
}

function inferTypeFromTypeAnnotation(
  annotation: t.TypeAnnotation | t.TSTypeAnnotation | null | undefined
): TypeInfo {
  if (!annotation) {
    return {
      type: 'any',
      confidence: 0.3,
      isUnion: false,
      isArray: false,
      isGeneric: false,
    };
  }

  // Handle TypeScript type annotations
  if (t.isTSTypeAnnotation(annotation)) {
    const tsType = annotation.typeAnnotation;

    if (t.isTSStringKeyword(tsType)) {
      return {
        type: 'string',
        confidence: 1.0,
        isUnion: false,
        isArray: false,
        isGeneric: false,
      };
    }

    if (t.isTSNumberKeyword(tsType)) {
      return {
        type: 'number',
        confidence: 1.0,
        isUnion: false,
        isArray: false,
        isGeneric: false,
      };
    }

    if (t.isTSBooleanKeyword(tsType)) {
      return {
        type: 'boolean',
        confidence: 1.0,
        isUnion: false,
        isArray: false,
        isGeneric: false,
      };
    }

    if (t.isTSArrayType(tsType)) {
      const elementType = inferTypeFromTypeAnnotation({
        type: 'TSTypeAnnotation',
        typeAnnotation: tsType.elementType,
      } as t.TSTypeAnnotation);

      return {
        type: 'Array',
        confidence: 1.0,
        isUnion: false,
        isArray: true,
        isGeneric: false,
        arrayElementType: elementType.type,
      };
    }

    if (t.isTSUnionType(tsType)) {
      const unionTypes = tsType.types.map(
        (type) =>
          inferTypeFromTypeAnnotation({
            type: 'TSTypeAnnotation',
            typeAnnotation: type,
          } as t.TSTypeAnnotation).type
      );

      return {
        type: unionTypes.join(' | '),
        confidence: 1.0,
        isUnion: true,
        isArray: false,
        isGeneric: false,
        unionTypes,
      };
    }
  }

  return {
    type: 'any',
    confidence: 0.5,
    isUnion: false,
    isArray: false,
    isGeneric: false,
  };
}

function hasJSDocComment(path: any, lines: string[]): boolean {
  const node = path.node;
  if (!node.loc) return false;

  const lineIndex = node.loc.start.line - 2; // Check line before function
  if (lineIndex >= 0 && lineIndex < lines.length) {
    const prevLine = lines[lineIndex];
    if (prevLine) {
      return prevLine.trim().includes('*/') || prevLine.trim().includes('*');
    }
  }

  return false;
}

function isExportedDeclaration(path: any): boolean {
  return (
    t.isExportNamedDeclaration(path.parent) ||
    t.isExportDefaultDeclaration(path.parent) ||
    (path.node.id &&
      path.node.id.name &&
      path.scope.hasGlobal(path.node.id.name))
  );
}

function estimateFunctionComplexity(func: t.Function | t.ClassMethod): number {
  let complexity = 1; // Base complexity

  // Simple AST walking without traverse
  const walkNode = (node: any): void => {
    if (!node || typeof node !== 'object') return;

    if (
      t.isIfStatement(node) ||
      t.isForStatement(node) ||
      t.isWhileStatement(node) ||
      t.isDoWhileStatement(node) ||
      t.isSwitchCase(node) ||
      t.isConditionalExpression(node) ||
      t.isLogicalExpression(node)
    ) {
      complexity++;
    }

    // Walk child nodes
    Object.values(node).forEach((child) => {
      if (Array.isArray(child)) {
        child.forEach(walkNode);
      } else if (child && typeof child === 'object') {
        walkNode(child);
      }
    });
  };

  walkNode(func.body);
  return complexity;
}

function estimateComplexity(lines: string[]): number {
  let complexity = 1;
  lines.forEach((line) => {
    if (
      line.includes('if ') ||
      line.includes('elif ') ||
      line.includes('for ') ||
      line.includes('while ') ||
      line.includes('try:') ||
      line.includes('except')
    ) {
      complexity++;
    }
  });
  return complexity;
}

function getDefaultValueString(node: t.Node): string {
  if (t.isStringLiteral(node)) return `"${node.value}"`;
  if (t.isNumericLiteral(node)) return node.value.toString();
  if (t.isBooleanLiteral(node)) return node.value.toString();
  if (t.isNullLiteral(node)) return 'null';
  return 'unknown';
}

function calculateCoverageScore(
  functions: FunctionAnalysis[],
  classes: ClassAnalysis[],
  variables: VariableAnalysis[]
): number {
  const totalItems = functions.length + classes.length + variables.length;
  if (totalItems === 0) return 100;

  const documentedItems =
    functions.filter((f) => f.hasDocumentation).length +
    classes.filter((c) => c.hasDocumentation).length +
    variables.filter((v) => v.hasDocumentation).length;

  return Math.round((documentedItems / totalItems) * 100);
}

// JSDoc generation functions
function generateFunctionJSDoc(
  name: string,
  parameters: ParameterInfo[],
  returnType: TypeInfo,
  isAsync: boolean
): string {
  const lines = ['/**'];

  // Description
  lines.push(` * ${capitalizeFirst(name)} function`);

  // Add complexity note for complex functions
  if (parameters.length > 3) {
    lines.push(
      ' * @description This function has multiple parameters and may benefit from detailed documentation'
    );
  }

  lines.push(' *');

  // Parameters
  parameters.forEach((param) => {
    const optional = param.isOptional ? '=' : '';
    const type = param.type.type;
    const defaultStr = param.hasDefault
      ? ` - Default: ${param.defaultValue}`
      : '';
    lines.push(
      ` * @param {${type}} ${param.name}${optional} - Parameter description${defaultStr}`
    );
  });

  // Return type
  if (returnType.type !== 'void') {
    const returnTypeStr = isAsync
      ? `Promise<${returnType.type}>`
      : returnType.type;
    lines.push(` * @returns {${returnTypeStr}} Return description`);
  }

  // Async note
  if (isAsync) {
    lines.push(' * @async');
  }

  // Example
  lines.push(' * @example');
  lines.push(` * // Example usage of ${name}`);
  const exampleParams = parameters
    .map((p) => (p.hasDefault ? '' : `${p.name}_value`))
    .filter(Boolean);
  const exampleCall = isAsync
    ? `await ${name}(${exampleParams.join(', ')})`
    : `${name}(${exampleParams.join(', ')})`;
  lines.push(` * ${exampleCall};`);

  lines.push(' */');

  return lines.join('\n');
}

function generateClassJSDoc(
  name: string,
  properties: PropertyInfo[],
  _methods: FunctionAnalysis[]
): string {
  const lines = ['/**'];

  lines.push(` * ${capitalizeFirst(name)} class`);
  lines.push(' * @description Class description here');
  lines.push(' *');

  // Constructor note
  lines.push(' * @class');

  // Properties
  if (properties.length > 0) {
    properties.forEach((prop) => {
      const visibility = prop.isPrivate ? '@private' : '@public';
      const staticNote = prop.isStatic ? '@static' : '';
      lines.push(
        ` * @property {${prop.type.type}} ${prop.name} ${visibility} ${staticNote} - Property description`
      );
    });
  }

  // Example
  lines.push(' * @example');
  lines.push(` * const instance = new ${name}();`);

  lines.push(' */');

  return lines.join('\n');
}

function generateVariableJSDoc(
  name: string,
  type: TypeInfo,
  kind: string
): string {
  const lines = ['/**'];

  lines.push(` * ${capitalizeFirst(name)} ${kind}`);
  lines.push(` * @type {${type.type}}`);

  if (kind === 'const') {
    lines.push(' * @constant');
  }

  lines.push(' */');

  return lines.join('\n');
}

// Python docstring generation
function parsePythonParameters(paramsStr: string): ParameterInfo[] {
  if (!paramsStr.trim()) return [];

  return paramsStr.split(',').map((param) => {
    const trimmed = param.trim();
    const hasDefault = trimmed.includes('=');
    const nameAndDefault = trimmed.split('=');
    const name = hasDefault ? nameAndDefault[0]?.trim() || 'unknown' : trimmed;

    return {
      name,
      type: {
        type: 'Any',
        confidence: 0.3,
        isUnion: false,
        isArray: false,
        isGeneric: false,
      },
      isOptional: hasDefault,
      hasDefault,
      defaultValue: hasDefault
        ? nameAndDefault[1]?.trim() || undefined
        : undefined,
    };
  });
}

function generatePythonDocstring(
  name: string,
  parameters: ParameterInfo[]
): string {
  const lines = ['"""'];

  lines.push(`${capitalizeFirst(name)} function.`);
  lines.push('');

  if (parameters.length > 0) {
    lines.push('Args:');
    parameters.forEach((param) => {
      const optional = param.isOptional ? ', optional' : '';
      const defaultStr = param.hasDefault
        ? ` Defaults to ${param.defaultValue}.`
        : '';
      lines.push(
        `    ${param.name} (${param.type.type}${optional}): Parameter description.${defaultStr}`
      );
    });
    lines.push('');
  }

  lines.push('Returns:');
  lines.push('    Any: Return description.');
  lines.push('');

  lines.push('Example:');
  lines.push(
    `    >>> ${name}(${parameters.map((p) => p.name + '_value').join(', ')})`
  );
  lines.push('    result');

  lines.push('"""');

  return lines.join('\n    ');
}

function generatePythonClassDocstring(name: string): string {
  const lines = ['"""'];

  lines.push(`${capitalizeFirst(name)} class.`);
  lines.push('');
  lines.push('Class description here.');
  lines.push('');

  lines.push('Attributes:');
  lines.push('    attribute_name (type): Attribute description.');
  lines.push('');

  lines.push('Example:');
  lines.push(`    >>> instance = ${name}()`);
  lines.push('    >>> instance.method()');

  lines.push('"""');

  return lines.join('\n    ');
}

// Code modification functions
function addJSDocToFunctions(
  code: string,
  functions: FunctionAnalysis[]
): string {
  const lines = code.split('\n');
  let modifiedCode = code;

  // Sort functions by line number in reverse order to avoid line number shifts
  const sortedFunctions = [...functions].sort((a, b) => b.line - a.line);

  sortedFunctions.forEach((func) => {
    const lineIndex = func.line - 1;
    if (lineIndex >= 0 && lineIndex < lines.length) {
      const functionLine = lines[lineIndex];
      if (functionLine) {
        const indentation = functionLine.match(/^(\s*)/)?.[1] || '';
        const docLines = func.suggestedDoc
          .split('\n')
          .map((line) => indentation + line);

        // Insert JSDoc before the function
        const beforeFunction = lines.slice(0, lineIndex).join('\n');
        const afterFunction = lines.slice(lineIndex).join('\n');

        modifiedCode =
          beforeFunction +
          (beforeFunction ? '\n' : '') +
          docLines.join('\n') +
          '\n' +
          afterFunction;

        // Update lines array for next iteration
        lines.splice(lineIndex, 0, ...docLines);
      }
    }
  });

  return modifiedCode;
}

function addPythonDocstrings(
  code: string,
  functions: FunctionAnalysis[],
  classes: ClassAnalysis[]
): string {
  const lines = code.split('\n');
  let modifiedLines = [...lines];

  // Process functions and classes in reverse line order
  const allItems = [...functions, ...classes].sort((a, b) => b.line - a.line);

  allItems.forEach((item) => {
    const lineIndex = item.line - 1;
    if (lineIndex >= 0 && lineIndex < modifiedLines.length) {
      const itemLine = modifiedLines[lineIndex];
      if (itemLine) {
        const indentation = itemLine.match(/^(\s*)/)?.[1] || '';
        const nextLineIndex = lineIndex + 1;

        // Check if next line already has a docstring
        if (nextLineIndex < modifiedLines.length) {
          const nextLine = modifiedLines[nextLineIndex];
          if (
            nextLine &&
            !nextLine.includes('"""') &&
            !nextLine.includes("'''")
          ) {
            const docstring = item.suggestedDoc;
            const docLines = docstring
              .split('\n')
              .map((line) => indentation + '    ' + line);

            // Insert docstring after the function/class definition
            modifiedLines.splice(nextLineIndex, 0, ...docLines);
          }
        }
      }
    }
  });

  return modifiedLines.join('\n');
}

function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function generateJavaScriptDocsResult(
  filePath: string,
  code: string,
  language: SupportedLanguage
): SuggestorResult {
  // Parse the JavaScript/TypeScript code
  const ast = parseJavaScriptCode(code, language);

  // Analyze functions, classes, and variables
  const functions = analyzeFunctions(ast, code);
  const classes = analyzeClasses(ast, code);
  const variables = analyzeVariables(ast, code);

  // Convert to unified suggestions
  const suggestions = convertToUnifiedDocSuggestions(
    functions,
    classes,
    variables
  );

  // Generate documentation artifacts
  const artifacts = generateDocumentationArtifacts(
    code,
    functions,
    classes,
    variables,
    filePath,
    language
  );

  // Generate summary
  const coverageScore = calculateCoverageScore(functions, classes, variables);
  const summary = generateSummary(
    suggestions,
    artifacts.length,
    `${language} code (${coverageScore}% documented)`
  );

  return {
    suggestions,
    artifacts,
    summary,
  };
}

function generatePythonDocstringsResult(
  filePath: string,
  code: string
): SuggestorResult {
  const lines = code.split('\n');
  const functions: FunctionAnalysis[] = [];
  const classes: ClassAnalysis[] = [];
  const variables: VariableAnalysis[] = [];

  // Simple regex-based Python function detection
  lines.forEach((line, index) => {
    const functionMatch = line.match(/^(\s*)def\s+(\w+)\s*\((.*?)\):/);
    if (functionMatch) {
      const [, indent, name, params] = functionMatch;
      const hasDocstring =
        index + 1 < lines.length &&
        lines[index + 1] &&
        (lines[index + 1]!.includes('"""') ||
          lines[index + 1]!.includes("'''"));

      functions.push({
        name: name || 'unknown',
        type: 'function',
        line: index + 1,
        column: indent ? indent.length : 0,
        parameters: parsePythonParameters(params || ''),
        returnType: {
          type: 'Any',
          confidence: 0.3,
          isUnion: false,
          isArray: false,
          isGeneric: false,
        },
        isAsync: line.includes('async def'),
        isExported: true,
        hasDocumentation: Boolean(hasDocstring),
        complexity: estimateComplexity(lines.slice(index)),
        suggestedDoc: generatePythonDocstring(
          name || 'unknown',
          parsePythonParameters(params || '')
        ),
      });
    }

    const classMatch = line.match(/^(\s*)class\s+(\w+)/);
    if (classMatch) {
      const [, indent, name] = classMatch;
      const hasDocstring =
        index + 1 < lines.length &&
        lines[index + 1] &&
        (lines[index + 1]!.includes('"""') ||
          lines[index + 1]!.includes("'''"));

      classes.push({
        name: name || 'unknown',
        line: index + 1,
        column: indent ? indent.length : 0,
        methods: [],
        properties: [],
        isExported: true,
        hasDocumentation: Boolean(hasDocstring),
        suggestedDoc: generatePythonClassDocstring(name || 'unknown'),
      });
    }
  });

  // Convert to unified suggestions
  const suggestions = convertToUnifiedDocSuggestions(
    functions,
    classes,
    variables
  );

  // Generate Python-specific artifacts
  const artifacts = generatePythonDocArtifacts(
    code,
    functions,
    classes,
    filePath
  );

  // Generate summary
  const coverageScore = calculateCoverageScore(functions, classes, variables);
  const summary = generateSummary(
    suggestions,
    artifacts.length,
    `Python code (${coverageScore}% documented)`
  );

  return {
    suggestions,
    artifacts,
    summary,
  };
}

function convertToUnifiedDocSuggestions(
  functions: FunctionAnalysis[],
  classes: ClassAnalysis[],
  variables: VariableAnalysis[]
): Suggestion[] {
  const suggestions: Suggestion[] = [];

  // Convert function documentation suggestions
  functions.forEach((func) => {
    if (!func.hasDocumentation) {
      const priority = func.isExported
        ? 'high'
        : func.complexity > 5
          ? 'medium'
          : 'low';

      suggestions.push(
        createSuggestion(
          'missing-jsdoc',
          priority as 'high' | 'medium' | 'low',
          `Add documentation for function '${func.name}'`,
          `Function '${func.name}' is missing documentation`,
          `Better code maintainability and developer understanding`,
          func.complexity > 5 ? 'medium' : 'low',
          {
            line: func.line,
            tags: ['documentation', 'function', func.type],
            benefits: [
              'Improved code readability',
              'Better developer experience',
              'Enhanced maintainability',
            ],
          }
        )
      );
    }
  });

  // Convert class documentation suggestions
  classes.forEach((cls) => {
    if (!cls.hasDocumentation) {
      suggestions.push(
        createSuggestion(
          'missing-jsdoc',
          cls.isExported ? 'high' : 'medium',
          `Add documentation for class '${cls.name}'`,
          `Class '${cls.name}' is missing documentation`,
          `Better code understanding and API documentation`,
          'low',
          {
            line: cls.line,
            tags: ['documentation', 'class'],
            benefits: [
              'Clear API documentation',
              'Better developer onboarding',
            ],
          }
        )
      );
    }
  });

  // Convert variable documentation suggestions (for exported constants)
  variables.forEach((variable) => {
    if (
      !variable.hasDocumentation &&
      variable.isExported &&
      variable.type === 'const'
    ) {
      suggestions.push(
        createSuggestion(
          'missing-jsdoc',
          'low',
          `Add documentation for constant '${variable.name}'`,
          `Exported constant '${variable.name}' could benefit from documentation`,
          `Clear API documentation for exported constants`,
          'low',
          {
            line: variable.line,
            tags: ['documentation', 'constant', 'export'],
          }
        )
      );
    }
  });

  return suggestions;
}

function generateDocumentationArtifacts(
  code: string,
  functions: FunctionAnalysis[],
  classes: ClassAnalysis[],
  variables: VariableAnalysis[],
  filePath: string,
  language: SupportedLanguage
): DocArtifact[] {
  const artifacts: DocArtifact[] = [];

  // Generate diff for adding JSDoc to undocumented functions
  const undocumentedFunctions = functions.filter(
    (f) => !f.hasDocumentation && f.isExported
  );
  if (undocumentedFunctions.length > 0) {
    const documentedCode = addJSDocToFunctions(code, undocumentedFunctions);
    if (documentedCode !== code) {
      const diff = createTwoFilesPatch(
        filePath,
        filePath,
        code,
        documentedCode,
        'Original',
        'With JSDoc Documentation'
      );

      artifacts.push(
        createArtifact(
          'diff',
          'JSDoc Documentation Addition',
          `Add comprehensive JSDoc documentation for ${undocumentedFunctions.length} functions`,
          diff,
          {
            filePath,
            language,
            metadata: {
              functionsCount: undocumentedFunctions.length,
              transformationType: 'jsdoc-addition',
            },
          }
        )
      );
    }
  }

  // Generate documentation guide if there are many undocumented items
  const totalUndocumented =
    functions.filter((f) => !f.hasDocumentation).length +
    classes.filter((c) => !c.hasDocumentation).length +
    variables.filter((v) => !v.hasDocumentation && v.isExported).length;

  if (totalUndocumented > 5) {
    const guide = generateDocumentationGuide(
      functions,
      classes,
      variables,
      language
    );
    artifacts.push(
      createArtifact(
        'documentation',
        'Documentation Style Guide',
        'Comprehensive guide for documenting this codebase',
        guide,
        {
          filePath: filePath.replace(/\.(js|ts|py)$/, '-docs-guide.md'),
          language: 'markdown',
          metadata: {
            undocumentedCount: totalUndocumented,
            language,
          },
        }
      )
    );
  }

  return artifacts;
}

function generatePythonDocArtifacts(
  code: string,
  functions: FunctionAnalysis[],
  classes: ClassAnalysis[],
  filePath: string
): DocArtifact[] {
  const artifacts: DocArtifact[] = [];

  // Generate diff for adding docstrings
  const undocumentedFunctions = functions.filter((f) => !f.hasDocumentation);
  if (undocumentedFunctions.length > 0) {
    const documentedCode = addPythonDocstrings(
      code,
      undocumentedFunctions,
      classes
    );
    if (documentedCode !== code) {
      const diff = createTwoFilesPatch(
        filePath,
        filePath,
        code,
        documentedCode,
        'Original',
        'With Python Docstrings'
      );

      artifacts.push(
        createArtifact(
          'diff',
          'Python Docstring Addition',
          `Add Google-style docstrings for ${undocumentedFunctions.length} functions`,
          diff,
          {
            filePath,
            language: 'python',
            metadata: {
              functionsCount: undocumentedFunctions.length,
              transformationType: 'docstring-addition',
            },
          }
        )
      );
    }
  }

  return artifacts;
}

function generateDocumentationGuide(
  functions: FunctionAnalysis[],
  classes: ClassAnalysis[],
  _variables: VariableAnalysis[],
  language: SupportedLanguage
): string {
  const guide = [
    `# Documentation Guide for ${language.toUpperCase()} Code`,
    '',
  ];

  guide.push('## Overview');
  guide.push(
    `This guide provides documentation standards for your ${language} codebase.`
  );
  guide.push('');

  // Function documentation
  const undocumentedFunctions = functions.filter((f) => !f.hasDocumentation);
  if (undocumentedFunctions.length > 0) {
    guide.push('## Functions Needing Documentation');
    undocumentedFunctions.forEach((func) => {
      guide.push(`### ${func.name} (line ${func.line})`);
      guide.push(`- Type: ${func.type}`);
      guide.push(`- Complexity: ${func.complexity}`);
      guide.push(`- Exported: ${func.isExported ? 'Yes' : 'No'}`);
      guide.push(`- Parameters: ${func.parameters.length}`);
      guide.push('');
    });
  }

  // Class documentation
  const undocumentedClasses = classes.filter((c) => !c.hasDocumentation);
  if (undocumentedClasses.length > 0) {
    guide.push('## Classes Needing Documentation');
    undocumentedClasses.forEach((cls) => {
      guide.push(`### ${cls.name} (line ${cls.line})`);
      guide.push(`- Methods: ${cls.methods.length}`);
      guide.push(`- Properties: ${cls.properties.length}`);
      guide.push(`- Exported: ${cls.isExported ? 'Yes' : 'No'}`);
      guide.push('');
    });
  }

  // Documentation standards
  guide.push('## Documentation Standards');
  if (language === 'python') {
    guide.push('### Python Docstring Format (Google Style)');
    guide.push('```python');
    guide.push('def example_function(param1: str, param2: int = 10) -> bool:');
    guide.push('    """');
    guide.push('    Brief description of the function.');
    guide.push('    ');
    guide.push('    Args:');
    guide.push('        param1 (str): Description of param1.');
    guide.push(
      '        param2 (int, optional): Description of param2. Defaults to 10.'
    );
    guide.push('    ');
    guide.push('    Returns:');
    guide.push('        bool: Description of return value.');
    guide.push('    ');
    guide.push('    Example:');
    guide.push('        >>> example_function("test", 5)');
    guide.push('        True');
    guide.push('    """');
    guide.push('    return True');
    guide.push('```');
  } else {
    guide.push('### JSDoc Format');
    guide.push('```javascript');
    guide.push('/**');
    guide.push(' * Brief description of the function');
    guide.push(' * ');
    guide.push(' * @param {string} param1 - Description of param1');
    guide.push(' * @param {number} param2 - Description of param2');
    guide.push(' * @returns {boolean} Description of return value');
    guide.push(' * @example');
    guide.push(' * // Example usage');
    guide.push(' * exampleFunction("test", 5);');
    guide.push(' */');
    guide.push('function exampleFunction(param1, param2) {');
    guide.push('  return true;');
    guide.push('}');
    guide.push('```');
  }

  return guide.join('\n');
}
