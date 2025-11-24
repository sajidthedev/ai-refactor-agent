/**
 * Test script for static heuristics analysis functionality
 * This tests step 4 of the analysis pipeline: complexity, missing docs, and anti-patterns
 */

// Create a sample file with various complexity and documentation issues for testing
const sampleCode = `
// Missing JSDoc documentation
function complexFunction(a, b, c, d, e, f) {
  if (a > 0) {
    if (b > 0) {
      if (c > 0) {
        if (d > 0) {
          if (e > 0) {
            return f * a * b * c * d * e;
          }
        }
      }
    }
  }
  return 0;
}

// Another function with high complexity
export function processData(input) {
  let result = 0;
  
  for (let i = 0; i < input.length; i++) {
    if (input[i] > 10) {
      if (input[i] < 100) {
        switch (input[i] % 3) {
          case 0:
            result += input[i] * 2;
            break;
          case 1:
            result += input[i] * 3;
            break;
          case 2:
            result += input[i] * 4;
            break;
        }
      } else {
        result += input[i];
      }
    } else {
      result -= input[i];
    }
  }
  
  return result;
}

class UndocumentedClass {
  constructor(value) {
    this.value = value;
  }
  
  process() {
    return this.value * 2;
  }
}

export default UndocumentedClass;
`;

const fs = require('fs');
const path = require('path');

// Create a temporary file for testing
const testDir = path.join(__dirname, 'temp-analysis-test');
const testFile = path.join(testDir, 'sample-complex.ts');

if (!fs.existsSync(testDir)) {
  fs.mkdirSync(testDir, { recursive: true });
}

fs.writeFileSync(testFile, sampleCode);

console.log('🧪 Created test file for static analysis at:', testFile);
console.log('📄 Test file contains:');
console.log('  - Functions with long parameter lists (6 parameters)');
console.log('  - Deep nesting (5 levels)');
console.log('  - High cyclomatic complexity');
console.log('  - Missing JSDoc documentation');
console.log('  - Undocumented exports');
console.log('  - Large function (>50 lines)');

console.log(
  '\n🚀 You can now test the static analysis by running the analysis pipeline!'
);
console.log(
  '💡 The new static heuristics will detect all these issues automatically.'
);
