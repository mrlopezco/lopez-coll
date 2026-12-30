export interface Experience {
  title: string
  org: string
  start: string
  end: string
  workplace: string
  country: string
  highlights: string[]
}

export const profile = {
  title: 'Senior Solution Architect, Dynamics 365',
  location: 'Calgary, Canada',
  intro:
    'I lead Dynamics 365 Finance & Operations implementations at Hitachi Solutions Canada and design the solutions my teams deliver.',
  cvHref: '/static/CV-Ignacio-LopezColl.pdf',
}

export const story = [
  "I'm Ignacio, a Senior Solution Architect for Microsoft Dynamics 365 at Hitachi Solutions Canada. Ever since I finished university, I've been working in the Microsoft Dynamics field. Today I lead up to 5 project teams with up to 30 people, and I really enjoy being the person my clients turn to when they face a difficult decision. I walk their executives through the pros and cons of each option and what it would mean for their business.",
  'My journey started in 2016 as a junior finance consultant at HSO in Germany, where I learned Microsoft Dynamics AX 2012. At first, I found it quite challenging, especially dealing with accounting. But I soon realized that my university studies had prepared me well, and over time finance became the area I know best.',
  'I spent the first 5 years of my career in retail, working with everyone from fashion brands to brick-and-mortar technology stores. Retail has always been the industry that interests me most, because it asks you to stay so focused on the customer.',
  'As I gained more experience, I moved up to a senior finance consultant role. That path eventually brought me to Canada with Hitachi Solutions in 2019, and in 2021 I took on new challenges as a solution architect. I began by leading finance implementations and gradually expanded into supply chain and manufacturing. In 2024 I took on the role of Enterprise Architect on a large field-service program in the US, with more than 70 locations and 3,200 employees.',
  "One thing I've learned along the way is that adoption has to be part of every design decision. You can build the most awesome solution, but if people don't use it or it isn't introduced properly, the company is losing money.",
  "I'm a very curious person and I love trying out new tools, especially in the open-source space. After settling in Canada, I poured some of that energy into two side projects I'm especially proud of: Plaza 365, which gathered great content from Microsoft Dynamics experts, and BiziApps, which tracked job opportunities in the Microsoft Business Applications space. Both are retired now, but what I learned from them still helps me in my work today.",
]

export const expertise = [
  {
    title: 'Delivery leadership',
    icon: 'busts-in-silhouette',
    description:
      'I lead project teams and keep scope, budget, and timeline on track. I advise executives in steering committee meetings. After go-live, I lead rollouts into other parts of the business, including new legal entities.',
  },
  {
    title: 'Dynamics 365 Finance & Operations',
    icon: 'bar-chart',
    description:
      'I lead the blueprint phase and map current and future-state processes. Finance is where I go deepest. I also cover supply chain, manufacturing, and Project Management and Accounting.',
  },
  {
    title: 'Integrations and multi-app architecture',
    icon: 'link',
    description:
      'I connect Finance & Operations with Field Service, Customer Service, and Sales, and I design Dual Write solutions. My work includes Azure integrations and middleware, plus integrations with Workday, ServiceNow, and Salesforce. When the platform needs an extension, I work with ISVs such as Avalara, SKGlobal, and SAP Concur.',
  },
  {
    title: 'AI in delivery',
    icon: 'robot-face',
    description:
      "I'm piloting an AI-centric implementation methodology and an AI platform connected to Azure DevOps. The target is 30-50% faster implementation time. I also use AI in internal consulting tools, in integrations, and in Field Service work orders. I build with Microsoft Foundry, Copilot Studio, Microsoft Agent Framework, custom MCP servers, and RAG.",
  },
]

export const skills = [
  {
    category: 'Finance & Operations',
    items: [
      'Finance (all modules)',
      'Supply chain',
      'Manufacturing',
      'Project Management and Accounting',
    ],
  },
  {
    category: 'Other Dynamics apps',
    items: ['Field Service', 'Customer Service', 'Sales', 'Retail POS'],
  },
  {
    category: 'Delivery',
    items: [
      'Blueprint and solution design',
      'Team leadership',
      'Integration design',
      'Data migration strategy',
      'Testing strategy',
      'Go-live strategy',
      'Environment strategy',
      'Azure DevOps',
    ],
  },
  {
    category: 'Pre-sales',
    items: ['Product demos', 'Discovery and envisioning sessions', 'Solution estimates'],
  },
  {
    category: 'AI and platform',
    items: ['Microsoft Foundry', 'Copilot Studio', 'Microsoft Agent Framework', 'MCP', 'RAG'],
  },
  {
    category: 'Also used',
    items: ['Python', 'SQL', 'React', 'HTML', 'CSS', 'Tailwind', 'PHP'],
  },
]

export const experiences: Experience[] = [
  {
    title: 'Senior Solution Architect',
    org: 'Hitachi Solutions Canada Ltd.',
    start: '04/2023',
    end: 'Present',
    workplace: 'Calgary (Canada)',
    country: 'canada',
    highlights: [
      'Lead up to 5 teams with up to 30 project members across finance, supply chain, and manufacturing',
      'Lead the blueprint phase and the workstreams for integrations, data migration, testing, and go-live strategy',
      'Took on the Enterprise Architect role in 2024 across Field Service, Customer Service, and Finance & Operations on a US program with 70+ locations, 3,200 employees, and revenue close to $1B',
    ],
  },
  {
    title: 'Solution Architect, Dynamics 365 Finance & Operations',
    org: 'Hitachi Solutions Canada Ltd.',
    start: '04/2021',
    end: '04/2023',
    workplace: 'Calgary (Canada)',
    country: 'canada',
    highlights: [
      'Led finance implementations end to end, from sales support through post-launch',
      'Drove solution design across finance, supply chain, and integration workstreams',
      "Advised projects across multiple Hitachi legal entities and represented consultants on Hitachi's community council",
    ],
  },
  {
    title: 'Senior Finance Consultant, Dynamics 365 Finance & Operations',
    org: 'Hitachi Solutions Canada Ltd.',
    start: '08/2019',
    end: '04/2021',
    workplace: 'Calgary (Canada)',
    country: 'canada',
    highlights: [
      'Served as finance lead on D365 Finance and Operations implementations',
      'Designed customizations in D365 Finance and PowerApps / Microsoft Flow',
      "Drove Hitachi's internal initiative to build a business process repository",
    ],
  },
  {
    title: 'Senior Finance Consultant, Dynamics 365 Finance & Operations',
    org: 'Hitachi Solutions Germany GmbH',
    start: '09/2017',
    end: '08/2019',
    workplace: 'Nürnberg (Germany)',
    country: 'germany',
    highlights: [
      'Managed financial ERP rollouts to European subsidiaries, specializing in retail processes',
    ],
  },
  {
    title: 'Finance Consultant, AX 2012',
    org: 'HSO Enterprise Solutions GmbH',
    start: '11/2016',
    end: '09/2017',
    workplace: 'Böblingen (Germany)',
    country: 'germany',
    highlights: [
      'Configured advanced bank and cash management: SEPA payments and MT940 reconciliation',
      'Defined data interfaces between ERP systems and third-party software',
      'Replaced legacy ERP solutions including AX 4.0 and DATEV',
    ],
  },
  {
    title: 'Junior Finance Consultant, AX 2012',
    org: 'HSO Enterprise Solutions GmbH',
    start: '03/2016',
    end: '11/2016',
    workplace: 'Böblingen (Germany)',
    country: 'germany',
    highlights: [
      'Delivered key-user training for Dynamics AX 2012 and D365 accounting and controlling',
      'Parameterized fixed assets to German HGB requirements',
    ],
  },
]

export const education = {
  degree: 'Bachelor of Arts (B.A.) Accounting & Controlling',
  school: 'DHBW Villingen-Schwenningen (Germany)',
}

export const languages = ['Spanish', 'German', 'English']
