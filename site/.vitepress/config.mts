import { defineConfig } from 'vitepress'

const repo = 'https://atomgit.com/huqi/arkcompat'
const base = '/arkcompat/'

export default defineConfig({
  base,
  title: 'ArkCompat',
  description: 'HarmonyOS 三方库兼容性扫描与迁移评估工具链',
  lang: 'zh-CN',
  cleanUrls: true,
  lastUpdated: true,
  srcExclude: ['**/README.md'],
  themeConfig: {
    socialLinks: [{ icon: 'github', link: repo }],
    footer: {
      message: '原创贡献以 MIT 许可发布；第三方材料保留各自条款。',
      copyright: '独立社区项目，与任何厂商无隶属或背书关系。',
    },
    editLink: {
      pattern: `${repo}/edit/main/site/:path`,
      text: '在 AtomGit 上编辑此页',
    },
    search: { provider: 'local' },
  },
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      themeConfig: {
        nav: [
          { text: '指南', link: '/getting-started' },
          { text: 'CLI', link: '/cli' },
          { text: '集成', link: '/integrations' },
          { text: '架构', link: '/architecture' },
        ],
        sidebar: [
          {
            text: '开始',
            items: [
              { text: '简介', link: '/' },
              { text: '快速开始', link: '/getting-started' },
              { text: 'CLI 参考', link: '/cli' },
              { text: '常见问题', link: '/faq' },
            ],
          },
          {
            text: '概念',
            items: [
              { text: '架构', link: '/architecture' },
              { text: '能力与限制', link: '/capabilities' },
              { text: '规则、知识库与报告', link: '/rules-and-reports' },
            ],
          },
          {
            text: '集成',
            items: [{ text: '全部入口', link: '/integrations' }],
          },
          {
            text: '参与',
            items: [{ text: '贡献指南', link: '/contributing' }],
          },
        ],
        outline: { label: '本页目录', level: [2, 3] },
        docFooter: { prev: '上一篇', next: '下一篇' },
        returnToTopLabel: '回到顶部',
        darkModeSwitchLabel: '主题',
        sidebarMenuLabel: '菜单',
        lastUpdatedText: '最后更新',
      },
    },
    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      themeConfig: {
        nav: [
          { text: 'Guide', link: '/en/getting-started' },
          { text: 'CLI', link: '/en/cli' },
          { text: 'Integrations', link: '/en/integrations' },
          { text: 'Architecture', link: '/en/architecture' },
        ],
        sidebar: [
          {
            text: 'Getting started',
            items: [
              { text: 'Introduction', link: '/en/' },
              { text: 'Quick start', link: '/en/getting-started' },
              { text: 'CLI reference', link: '/en/cli' },
              { text: 'FAQ', link: '/en/faq' },
            ],
          },
          {
            text: 'Concepts',
            items: [
              { text: 'Architecture', link: '/en/architecture' },
              { text: 'Capabilities and limits', link: '/en/capabilities' },
              { text: 'Rules, knowledge and reports', link: '/en/rules-and-reports' },
            ],
          },
          {
            text: 'Integrations',
            items: [{ text: 'All entry points', link: '/en/integrations' }],
          },
          {
            text: 'Contribute',
            items: [{ text: 'Contributing', link: '/en/contributing' }],
          },
        ],
        outline: { label: 'On this page', level: [2, 3] },
        docFooter: { prev: 'Previous', next: 'Next' },
        returnToTopLabel: 'Return to top',
        darkModeSwitchLabel: 'Appearance',
        sidebarMenuLabel: 'Menu',
        lastUpdatedText: 'Last updated',
      },
    },
  },
})
