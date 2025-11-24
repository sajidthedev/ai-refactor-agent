import { createRouter, createWebHistory } from 'vue-router';
import Dashboard from '@/pages/Dashboard.vue';
import RepoConnect from '@/pages/RepoConnect.vue';
import Analyses from '@/pages/Analyses.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'Dashboard',
      component: Dashboard,
    },
    {
      path: '/repos/connect',
      name: 'RepoConnect',
      component: RepoConnect,
    },
    {
      path: '/analyses',
      name: 'Analyses',
      component: Analyses,
    },
    {
      path: '/analyses/:analysisId',
      name: 'AnalysisDetail',
      component: Analyses,
      props: true,
    },
    {
      path: '/repos/:id/analyses',
      name: 'RepoAnalyses',
      component: Analyses,
      props: true,
    },
    {
      path: '/repos/:id/analyses/:analysisId',
      name: 'RepoAnalysisDetail',
      component: Analyses,
      props: true,
    },
  ],
});

export default router;
