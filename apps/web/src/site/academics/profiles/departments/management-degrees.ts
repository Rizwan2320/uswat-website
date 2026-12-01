import type { DisciplineProfile } from '../../types'
import { year } from '../core'
import { pictures } from '../sciences/core'

import { SLUG } from './management'

/* The eight Management and Commerce degrees that the department's page names but that had no page of their own (the BBA (Hons) has one in management.ts):
   BS Digital Marketing, BS Business Analytics, BS Accounting and Finance, BS Islamic Banking and Finance, MBA, Executive MBA, MS in Management Sciences and
   PhD in Management Sciences. FROM THE UNIVERSITY'S PAGE, read 2026-11-06 (saved copy on the owner's Drive): the eight names, and that the MBA and the EMBA each
   run for business and non-business streams. The page gives no eligibility rule, fee, seat number, duration or course list for any of them, so each page is `draft`:
   the study plan, outcomes, careers and questions are illustrative text for the template that the department has not checked, the lengths shown follow the usual
   pattern (four years for a BS, two for a master's, three for a PhD) and the page says they are not confirmed. Replace them, then set `reviewed`. */

const ART = 'management-and-commerce'
const SAYS = 'The department’s page names this degree but gives no entry requirement; the merit criteria are announced with each intake on the admissions page.'
const LEDE = 'This study plan is illustrative: the department’s page names the degree but gives no course list. Elective courses are chosen from the tracks below.'
const LENGTH = (what: string, years: string) => ({
  q: 'How long is the programme?',
  a: `The department has not published the length of ${what}. The plan shown is a draft over ${years}; the department confirms the approved scheme of studies for each intake.`,
})
const ADMISSION = { q: 'What do I need to apply?', a: SAYS }
const WHERE = { q: 'Where can I read the admission rules?', a: 'The admissions portal opens when an intake is announced, and merit lists are published on the university notices page.' }

export const bsDigitalMarketing: DisciplineProfile = {
  slug: 'bs-digital-marketing',
  department: SLUG,
  status: 'draft',
  name: 'BS Digital Marketing',
  shortName: 'Digital Marketing',
  curriculumLede: LEDE,
  tagline: 'Reach customers where they are, online.',
  summary: 'Marketing, consumer behaviour, search, social media, content and analytics over four years, with campaigns for real local businesses.',
  ...pictures('bs-digital-marketing', ART, 'BS Digital Marketing. Department of Management and Commerce, University of Swat.', 'Illustration for BS Digital Marketing'),
  about: [
    'The BS in Digital Marketing teaches how businesses find, win and keep customers online: search, social media, e-mail, content and paid advertising, measured with data.',
    'Students plan and run small campaigns for local businesses and finish with a project that takes a product from idea to audience. This text is illustrative and has not been checked by the department.',
  ],
  whyStudy: [
    { icon: 'rocket', title: 'Skills every firm wants', text: 'Online selling and advertising are part of almost every business.' },
    { icon: 'chart', title: 'Measured results', text: 'Campaigns are judged by numbers, not guesses.' },
    { icon: 'briefcase', title: 'Real briefs', text: 'Campaign work for local shops, hotels and start-ups.' },
    { icon: 'globe', title: 'Local and global', text: 'Sell a Swat product to a customer anywhere.' },
  ],
  outcomes: [
    'Explain how consumers find, compare and choose products online.',
    'Plan a digital campaign with a goal, an audience and a budget.',
    'Write and edit content for social media, search and e-mail.',
    'Measure a campaign with analytics and report what worked.',
    'Use the main advertising and analytics tools responsibly.',
    'Present a marketing plan to a client.',
  ],
  years: [
    year(1, ['Introduction to Business', 'Principles of Marketing', 'Functional English', 'Islamic Studies', 'Computer Applications'], ['Principles of Management', 'Consumer Behavior', 'Expository Writing', 'Pakistan Studies', 'Business Mathematics']),
    year(2, ['Digital Marketing Fundamentals', 'Business Statistics', 'Financial Accounting', 'Brand Management', 'Business Communication'], ['Content Marketing', 'Social Media Marketing', 'Marketing Research', 'Microeconomics', 'Web Basics for Marketers']),
    year(3, ['Search Engine Marketing', 'Marketing Analytics', 'E-commerce', 'Advertising and Creative Design', 'Elective I'], ['Email and Mobile Marketing', 'Digital Strategy', 'Business Law', 'Elective II', 'Internship']),
    year(4, ['Marketing Technology', 'Elective III', 'Entrepreneurship', 'Capstone Project I'], ['Digital Ethics and Privacy', 'Elective IV', 'Seminar', 'Capstone Project II']),
  ],
  tracks: [
    { icon: 'search', title: 'Search and advertising', text: 'Being found and paying to be seen.' },
    { icon: 'users', title: 'Social and content', text: 'Building an audience with useful content.' },
    { icon: 'chart', title: 'Analytics', text: 'Turning clicks into decisions.' },
    { icon: 'rocket', title: 'E-commerce', text: 'Online shops, payments and delivery.' },
  ],
  skills: [
    { group: 'Marketing', items: ['Campaign planning', 'Content writing', 'Search and social advertising', 'Brand design basics'] },
    { group: 'Analysis', items: ['Web analytics', 'Spreadsheet reports', 'Survey design'] },
    { group: 'Professional', items: ['Client communication', 'Teamwork', 'Ethics and privacy'] },
  ],
  careers: [
    { icon: 'rocket', title: 'Digital marketer', text: 'Firms, agencies and start-ups.' },
    { icon: 'chart', title: 'Marketing analyst', text: 'Reading campaign data and advising on it.' },
    { icon: 'globe', title: 'E-commerce manager', text: 'Running an online shop.' },
    { icon: 'briefcase', title: 'Own business', text: 'Selling a product or service online.' },
    { icon: 'cap', title: 'Teacher or researcher', text: 'MBA, MS and further study.' },
  ],
  faq: [ADMISSION, LENGTH('this degree', 'four years, in eight semesters'), { q: 'Is there a final project?', a: 'The plan ends with a capstone project in the last two semesters, supervised and presented to the department.' }, WHERE],
}

export const bsBusinessAnalytics: DisciplineProfile = {
  slug: 'bs-business-analytics',
  department: SLUG,
  status: 'draft',
  name: 'BS Business Analytics',
  shortName: 'Business Analytics',
  curriculumLede: LEDE,
  tagline: 'Turn a firm’s data into decisions.',
  summary: 'Statistics, databases, spreadsheets, programming for data and business decision-making over four years, with projects on real business data.',
  ...pictures('bs-business-analytics', ART, 'BS Business Analytics. Department of Management and Commerce, University of Swat.', 'Illustration for BS Business Analytics'),
  about: [
    'The BS in Business Analytics teaches how to collect, clean and read business data, and how to turn it into a recommendation a manager can act on.',
    'Students learn statistics, databases and basic programming, and work on projects with sales, stock and customer data. This text is illustrative and has not been checked by the department.',
  ],
  whyStudy: [
    { icon: 'chart', title: 'Decisions from data', text: 'Managers want evidence, and analysts supply it.' },
    { icon: 'database', title: 'Hands-on with data', text: 'Databases, spreadsheets and dashboards from the first year.' },
    { icon: 'briefcase', title: 'Business first', text: 'Every tool is learned to answer a business question.' },
    { icon: 'code', title: 'Light programming', text: 'Enough code to automate the work.' },
  ],
  outcomes: [
    'Frame a business question that data can answer.',
    'Clean, combine and summarise a data set.',
    'Apply statistics to forecast and compare.',
    'Build a dashboard and explain it to a manager.',
    'Write short programs to automate analysis.',
    'Report findings clearly, with their limits.',
  ],
  years: [
    year(1, ['Introduction to Business', 'Principles of Management', 'Calculus for Business', 'Functional English', 'Islamic Studies'], ['Programming Basics', 'Financial Accounting', 'Statistics I', 'Expository Writing', 'Pakistan Studies']),
    year(2, ['Statistics II', 'Database Systems', 'Principles of Marketing', 'Microeconomics', 'Spreadsheet Modelling'], ['Data Visualization', 'Operations Management', 'Business Communication', 'Macroeconomics', 'Programming for Data']),
    year(3, ['Predictive Analytics', 'Business Research Methods', 'Management Information Systems', 'Forecasting', 'Elective I'], ['Optimization Methods', 'Customer and Marketing Analytics', 'Data Ethics', 'Elective II', 'Internship']),
    year(4, ['Analytics for Finance and Operations', 'Elective III', 'Entrepreneurship', 'Capstone Project I'], ['Big Data Tools', 'Elective IV', 'Seminar', 'Capstone Project II']),
  ],
  tracks: [
    { icon: 'chart', title: 'Statistics and forecasting', text: 'Estimating, testing and predicting.' },
    { icon: 'database', title: 'Data management', text: 'Databases and clean data.' },
    { icon: 'briefcase', title: 'Business applications', text: 'Marketing, finance and operations.' },
    { icon: 'code', title: 'Programming for data', text: 'Scripts and simple models.' },
  ],
  skills: [
    { group: 'Technical', items: ['Spreadsheets', 'SQL', 'Data visualization', 'A data programming language'] },
    { group: 'Analysis', items: ['Statistics', 'Forecasting', 'Case analysis'] },
    { group: 'Professional', items: ['Report writing', 'Presenting findings', 'Ethics with data'] },
  ],
  careers: [
    { icon: 'chart', title: 'Business analyst', text: 'Firms, banks and public bodies.' },
    { icon: 'database', title: 'Data analyst', text: 'Cleaning and reporting data.' },
    { icon: 'briefcase', title: 'Operations or planning officer', text: 'Using data to plan stock and staff.' },
    { icon: 'rocket', title: 'Start-up founder', text: 'Data-led products and services.' },
    { icon: 'cap', title: 'Teacher or researcher', text: 'MBA, MS and further study.' },
  ],
  faq: [ADMISSION, LENGTH('this degree', 'four years, in eight semesters'), { q: 'Do I need to know programming first?', a: 'The plan starts with the basics, so no earlier programming is assumed; the department has not published a rule either way.' }, WHERE],
}

export const bsAccountingFinance: DisciplineProfile = {
  slug: 'bs-accounting-and-finance',
  department: SLUG,
  status: 'draft',
  name: 'BS Accounting and Finance',
  shortName: 'Accounting and Finance',
  curriculumLede: LEDE,
  tagline: 'Keep the books. Read the markets.',
  summary: 'Financial and cost accounting, auditing, taxation, corporate finance and investment over four years, with internships in firms and banks.',
  ...pictures('bs-accounting-and-finance', ART, 'BS Accounting and Finance. Department of Management and Commerce, University of Swat.', 'Illustration for BS Accounting and Finance'),
  about: [
    'The BS in Accounting and Finance covers how organisations record money, report it, tax it, audit it and invest it.',
    'Students work with accounting software and real statements, and complete an internship before a final project. This text is illustrative and has not been checked by the department.',
  ],
  whyStudy: [
    { icon: 'chart', title: 'A language every firm uses', text: 'Accounts are how a business tells its story.' },
    { icon: 'briefcase', title: 'Many careers', text: 'Audit, tax, banking, investment and public finance.' },
    { icon: 'shield', title: 'Trust and ethics', text: 'Accounting rests on honest reporting.' },
    { icon: 'cap', title: 'A route to professional exams', text: 'The plan prepares students for further professional study.' },
  ],
  outcomes: [
    'Prepare and read the main financial statements.',
    'Cost a product and prepare a budget.',
    'Explain the basics of auditing and taxation.',
    'Value a project or a share using standard methods.',
    'Use accounting software and spreadsheets.',
    'Act on the ethics of reporting.',
  ],
  years: [
    year(1, ['Introduction to Business', 'Financial Accounting I', 'Business Mathematics', 'Functional English', 'Islamic Studies'], ['Financial Accounting II', 'Principles of Management', 'Microeconomics', 'Expository Writing', 'Pakistan Studies']),
    year(2, ['Cost Accounting', 'Business Statistics', 'Macroeconomics', 'Business Law', 'Computer Applications'], ['Management Accounting', 'Corporate Finance', 'Money and Banking', 'Business Communication', 'Principles of Marketing']),
    year(3, ['Auditing', 'Taxation', 'Intermediate Accounting', 'Investment Analysis', 'Elective I'], ['Financial Statement Analysis', 'Financial Markets', 'Accounting Information Systems', 'Elective II', 'Internship']),
    year(4, ['International Finance', 'Elective III', 'Business Ethics', 'Final Project I'], ['Risk Management', 'Elective IV', 'Seminar', 'Final Project II']),
  ],
  tracks: [
    { icon: 'book', title: 'Accounting and reporting', text: 'Statements, standards and audit.' },
    { icon: 'chart', title: 'Corporate finance', text: 'Budgets, capital and valuation.' },
    { icon: 'globe', title: 'Markets and investment', text: 'Shares, bonds and risk.' },
    { icon: 'shield', title: 'Tax and compliance', text: 'Rules, returns and controls.' },
  ],
  skills: [
    { group: 'Technical', items: ['Bookkeeping', 'Financial statements', 'Budgeting', 'Accounting software'] },
    { group: 'Analysis', items: ['Ratio analysis', 'Valuation', 'Spreadsheet modelling'] },
    { group: 'Professional', items: ['Report writing', 'Ethics', 'Client communication'] },
  ],
  careers: [
    { icon: 'book', title: 'Accountant', text: 'Firms, banks and public bodies.' },
    { icon: 'shield', title: 'Auditor', text: 'Audit firms and internal audit.' },
    { icon: 'chart', title: 'Finance officer or analyst', text: 'Companies, banks and brokerages.' },
    { icon: 'briefcase', title: 'Tax adviser', text: 'Returns and compliance for firms and families.' },
    { icon: 'cap', title: 'Professional study', text: 'Professional accounting exams, MBA or MS.' },
  ],
  faq: [ADMISSION, LENGTH('this degree', 'four years, in eight semesters'), { q: 'Does it lead to a professional qualification?', a: 'The department has not said. The plan is meant as a good base for professional exams, which are set by outside bodies.' }, WHERE],
}

export const bsIslamicBanking: DisciplineProfile = {
  slug: 'bs-islamic-banking-and-finance',
  department: SLUG,
  status: 'draft',
  name: 'BS Islamic Banking and Finance',
  shortName: 'Islamic Banking and Finance',
  curriculumLede: LEDE,
  tagline: 'Finance built on the principles of Islamic law.',
  summary: 'Banking and finance together with the rules of Islamic commercial law, Islamic financial products and Shariah governance over four years.',
  ...pictures('bs-islamic-banking-and-finance', ART, 'BS Islamic Banking and Finance. Department of Management and Commerce, University of Swat.', 'Illustration for BS Islamic Banking and Finance'),
  about: [
    'The BS in Islamic Banking and Finance combines the core of banking, accounting and finance with the rules of Islamic commercial law, and shows how Islamic banks and funds design their products.',
    'Students study the contracts behind Islamic finance, how a Shariah board reviews them, and how the sector is regulated. This text is illustrative and has not been checked by the department.',
  ],
  whyStudy: [
    { icon: 'book', title: 'Finance and its rules', text: 'Learn why Islamic finance prohibits interest and how it works without it.' },
    { icon: 'briefcase', title: 'A growing sector', text: 'Islamic banks, windows and funds need trained staff.' },
    { icon: 'shield', title: 'Shariah governance', text: 'How products are reviewed and kept compliant.' },
    { icon: 'chart', title: 'A full finance base', text: 'Accounting, markets and risk alongside the Islamic subjects.' },
  ],
  outcomes: [
    'Explain the main principles of Islamic commercial law and how they shape banking.',
    'Describe the common Islamic financing and investment contracts.',
    'Prepare and read the financial statements of a bank.',
    'Explain how Shariah review and regulation work.',
    'Compare an Islamic and a conventional product for a customer.',
    'Act on the ethics of finance.',
  ],
  years: [
    year(1, ['Introduction to Business', 'Financial Accounting I', 'Introduction to Islamic Finance', 'Functional English', 'Islamic Studies'], ['Principles of Management', 'Business Mathematics', 'Fundamentals of Islamic Law', 'Expository Writing', 'Pakistan Studies']),
    year(2, ['Principles of Banking', 'Microeconomics', 'Islamic Commercial Law', 'Business Statistics', 'Computer Applications'], ['Islamic Banking Products', 'Corporate Finance', 'Macroeconomics', 'Business Communication', 'Financial Accounting II']),
    year(3, ['Islamic Financial Contracts', 'Takaful and Islamic Insurance', 'Financial Markets', 'Research Methods', 'Elective I'], ['Shariah Governance and Regulation', 'Islamic Capital Markets', 'Risk Management', 'Elective II', 'Internship']),
    year(4, ['Islamic Microfinance', 'Elective III', 'Business Ethics', 'Final Project I'], ['Islamic Financial Institutions', 'Elective IV', 'Seminar', 'Final Project II']),
  ],
  tracks: [
    { icon: 'book', title: 'Islamic law of finance', text: 'Contracts, rules and rulings.' },
    { icon: 'briefcase', title: 'Islamic banking', text: 'Products, operations and customers.' },
    { icon: 'chart', title: 'Markets and funds', text: 'Sukuk, funds and takaful.' },
    { icon: 'shield', title: 'Governance and risk', text: 'Shariah review and regulation.' },
  ],
  skills: [
    { group: 'Technical', items: ['Banking operations', 'Financial statements', 'Islamic product structuring'] },
    { group: 'Analysis', items: ['Product comparison', 'Risk assessment', 'Case analysis'] },
    { group: 'Professional', items: ['Ethics', 'Client advice', 'Report writing'] },
  ],
  careers: [
    { icon: 'briefcase', title: 'Islamic banker', text: 'Islamic banks and Islamic windows of conventional banks.' },
    { icon: 'shield', title: 'Shariah compliance officer', text: 'Reviewing products and processes.' },
    { icon: 'chart', title: 'Finance analyst', text: 'Funds, takaful and microfinance.' },
    { icon: 'users', title: 'Microfinance officer', text: 'Community and development finance.' },
    { icon: 'cap', title: 'Teacher or researcher', text: 'MBA, MS and further study.' },
  ],
  faq: [ADMISSION, LENGTH('this degree', 'four years, in eight semesters'), { q: 'Do I have to be an expert in Islamic law?', a: 'No. The plan introduces the Islamic subjects from the first year; the department has not published a prerequisite.' }, WHERE],
}

export const mba: DisciplineProfile = {
  slug: 'mba',
  department: SLUG,
  status: 'draft',
  name: 'Master of Business Administration (MBA)',
  shortName: 'MBA',
  badge: 'MBA',
  level: 'MBA',
  duration: '2 years',
  curriculumLede: 'This study plan is illustrative: the department’s page names the MBA, for business and non-business streams, but gives no course list.',
  tagline: 'Lead a business, whatever you studied first.',
  summary: 'A master’s in business administration with a stream for graduates of business degrees and one for graduates of other subjects.',
  ...pictures('mba', ART, 'MBA. Department of Management and Commerce, University of Swat.', 'Illustration for the MBA'),
  about: [
    'The MBA prepares graduates to manage teams, money and markets. The department’s page says it runs for two kinds of student: those who have a business degree (the business stream) and those who studied another subject (the non-business stream).',
    'The plan below is illustrative: it starts with the core of management, finance, marketing and people, then moves to electives and a thesis or a project. The department has not checked this text.',
  ],
  whyStudy: [
    { icon: 'briefcase', title: 'For two kinds of graduate', text: 'A stream for business graduates and one for graduates of other subjects.' },
    { icon: 'layers', title: 'The whole business', text: 'Management, finance, marketing, operations and people.' },
    { icon: 'rocket', title: 'Lead and start', text: 'For managers and for those who want to found a firm.' },
    { icon: 'users', title: 'Learn with practitioners', text: 'Cases, industry visits and a project with a firm.' },
  ],
  outcomes: [
    'Analyse a business situation across finance, marketing, operations and people.',
    'Make and defend a decision using data.',
    'Lead a team and communicate a plan.',
    'Prepare a business plan or strategy.',
    'Carry out and report a research project.',
  ],
  years: [
    year(1, ['Management Theory and Practice', 'Managerial Accounting', 'Marketing Management', 'Business Statistics', 'Managerial Economics'], ['Financial Management', 'Organizational Behavior', 'Operations Management', 'Business Research Methods', 'Business Communication']),
    year(2, ['Strategic Management', 'Human Resource Management', 'Elective I', 'Elective II'], ['Entrepreneurship', 'Elective III', 'Thesis or Project']),
  ],
  tracks: [
    { icon: 'chart', title: 'Finance', text: 'Investment, banking and corporate finance.' },
    { icon: 'globe', title: 'Marketing', text: 'Brands, customers and digital channels.' },
    { icon: 'users', title: 'Human resources', text: 'People, culture and leadership.' },
    { icon: 'rocket', title: 'Entrepreneurship', text: 'Starting and growing a venture.' },
  ],
  skills: [
    { group: 'Business', items: ['Strategy', 'Financial analysis', 'Marketing planning', 'Negotiation'] },
    { group: 'Analysis', items: ['Business statistics', 'Case analysis', 'Research'] },
    { group: 'Leadership', items: ['Team leadership', 'Presenting', 'Ethics'] },
  ],
  careers: [
    { icon: 'briefcase', title: 'Manager', text: 'Firms across trade, services and industry.' },
    { icon: 'chart', title: 'Finance or marketing lead', text: 'Banks, firms and agencies.' },
    { icon: 'rocket', title: 'Entrepreneur', text: 'Starting and running a business.' },
    { icon: 'users', title: 'Consultant', text: 'Advising firms and public bodies.' },
    { icon: 'cap', title: 'Further study', text: 'MS or PhD in Management Sciences.' },
  ],
  faq: [
    { q: 'What are the business and non-business streams?', a: 'The department’s page says the MBA runs for both. The business stream is for graduates of business degrees and the non-business stream for graduates of other subjects; the page does not give the rules for either.' },
    ADMISSION,
    LENGTH('the MBA', 'two years, in four semesters'),
    WHERE,
  ],
}

export const emba: DisciplineProfile = {
  slug: 'executive-mba',
  department: SLUG,
  status: 'draft',
  name: 'Executive Master of Business Administration (EMBA)',
  shortName: 'Executive MBA',
  badge: 'EMBA',
  level: 'EMBA',
  duration: '2 years',
  curriculumLede: 'This study plan is illustrative: the department’s page names the EMBA, for business and non-business streams, but gives no course list.',
  tagline: 'An MBA for people already at work.',
  summary: 'A master’s in business administration for working managers, with a business stream and a non-business stream.',
  ...pictures('executive-mba', ART, 'Executive MBA. Department of Management and Commerce, University of Swat.', 'Illustration for the Executive MBA'),
  about: [
    'The Executive MBA is the department’s MBA for people who already work. Like the MBA, the department’s page says it runs for a business stream and a non-business stream.',
    'The plan below is illustrative. It assumes classes that fit around work, cases drawn from the students’ own firms and a final project on a real problem at work. The department has not checked this text.',
  ],
  whyStudy: [
    { icon: 'briefcase', title: 'Learn while you work', text: 'Classes planned around a working week.' },
    { icon: 'users', title: 'Learn from each other', text: 'A class of managers, owners and officers.' },
    { icon: 'layers', title: 'Use it on Monday', text: 'Cases and projects come from the students’ own workplaces.' },
    { icon: 'rocket', title: 'Move up', text: 'For managers and owners who want a wider view.' },
  ],
  outcomes: [
    'Analyse a business across finance, marketing, operations and people.',
    'Apply strategy and decision tools to a problem at work.',
    'Lead change in an organisation.',
    'Prepare and defend a plan for a real firm.',
    'Report a project on a workplace problem.',
  ],
  years: [
    year(1, ['Leading People and Organizations', 'Accounting for Managers', 'Marketing Strategy', 'Managerial Economics'], ['Financial Management', 'Operations and Supply Chains', 'Data for Decisions', 'Business Communication']),
    year(2, ['Corporate Strategy', 'Managing Change', 'Elective I'], ['Entrepreneurship and Innovation', 'Elective II', 'Executive Project']),
  ],
  tracks: [
    { icon: 'chart', title: 'Finance', text: 'Money, banks and investment decisions.' },
    { icon: 'globe', title: 'Marketing', text: 'Customers, brands and channels.' },
    { icon: 'users', title: 'Leadership', text: 'People, culture and change.' },
    { icon: 'rocket', title: 'Entrepreneurship', text: 'Growing a business.' },
  ],
  skills: [
    { group: 'Business', items: ['Strategy', 'Financial analysis', 'Operations planning'] },
    { group: 'Leadership', items: ['Leading change', 'Negotiation', 'Presenting'] },
    { group: 'Analysis', items: ['Data for decisions', 'Case analysis', 'Report writing'] },
  ],
  careers: [
    { icon: 'briefcase', title: 'Senior manager', text: 'Moving up in the same firm or another.' },
    { icon: 'rocket', title: 'Business owner', text: 'Running and growing a family or new firm.' },
    { icon: 'users', title: 'Public-sector officer', text: 'Management posts in public bodies.' },
    { icon: 'chart', title: 'Consultant', text: 'Advising firms and agencies.' },
    { icon: 'cap', title: 'Further study', text: 'MS or PhD in Management Sciences.' },
  ],
  faq: [
    { q: 'Who is it for?', a: 'The department’s page names the Executive MBA, for business and non-business streams. It does not say how many years of work are asked for; none is shown here.' },
    ADMISSION,
    LENGTH('the Executive MBA', 'two years, in four semesters'),
    WHERE,
  ],
}

export const msManagement: DisciplineProfile = {
  slug: 'ms-management-sciences',
  department: SLUG,
  status: 'draft',
  name: 'MS in Management Sciences',
  shortName: 'Management Sciences (MS)',
  badge: 'MS',
  level: 'MS',
  duration: '2 years',
  curriculumLede: 'This study plan is illustrative: the department’s page names the MS in Management Sciences but gives no course list.',
  tagline: 'Research training in management, finance and marketing.',
  summary: 'A research degree: coursework in methods and one area of management, then a thesis supervised by a member of the department.',
  ...pictures('ms-management-sciences', ART, 'MS in Management Sciences. Department of Management and Commerce, University of Swat.', 'Illustration for the MS in Management Sciences'),
  about: [
    'The MS in Management Sciences trains graduates to do research on management, finance, marketing and people at work. It leads to a thesis, and to the PhD.',
    'The plan below is illustrative: a year of coursework in research methods and one chosen area, then a thesis year. The department has not checked this text.',
  ],
  whyStudy: [
    { icon: 'search', title: 'Learn to do research', text: 'Methods, data and writing.' },
    { icon: 'users', title: 'A supervisor of your own', text: 'A thesis guided by a member of the department.' },
    { icon: 'cap', title: 'The way to the PhD', text: 'The department lists the PhD in Management Sciences.' },
    { icon: 'briefcase', title: 'Useful in work', text: 'Analysis and writing that firms and agencies value.' },
  ],
  outcomes: [
    'Review the research on a management question.',
    'Design a study with suitable methods and data.',
    'Analyse data with statistical software.',
    'Write and defend a thesis.',
    'Prepare a paper for a journal or a conference.',
  ],
  years: [
    year(1, ['Research Methods', 'Advanced Statistics', 'Management Theory', 'Area Course I'], ['Quantitative Data Analysis', 'Research Seminar', 'Area Course II', 'Area Course III']),
    year(2, ['Thesis I', 'Area Course IV'], ['Thesis II', 'Thesis Defence']),
  ],
  tracks: [
    { icon: 'chart', title: 'Finance', text: 'Markets, banking and corporate finance.' },
    { icon: 'globe', title: 'Marketing', text: 'Consumers and brands.' },
    { icon: 'users', title: 'Human resource management', text: 'People, behaviour and leadership.' },
    { icon: 'rocket', title: 'Entrepreneurship', text: 'New ventures and small firms.' },
  ],
  skills: [
    { group: 'Research', items: ['Literature review', 'Research design', 'Survey methods', 'Statistical software'] },
    { group: 'Writing', items: ['Thesis writing', 'Journal articles', 'Presenting'] },
    { group: 'Professional', items: ['Working with a supervisor', 'Ethics in research'] },
  ],
  careers: [
    { icon: 'cap', title: 'Lecturer', text: 'Teaching posts in colleges and universities.' },
    { icon: 'search', title: 'Researcher', text: 'Research roles in firms and agencies.' },
    { icon: 'chart', title: 'Analyst', text: 'Banks, firms and public bodies.' },
    { icon: 'briefcase', title: 'Manager', text: 'Roles that value research training.' },
    { icon: 'book', title: 'PhD study', text: 'The PhD in Management Sciences.' },
  ],
  faq: [ADMISSION, LENGTH('the MS', 'two years, in four semesters'), { q: 'Is there a thesis?', a: 'The plan shown ends with a thesis. The department has not published its own rules for it.' }, WHERE],
}

export const phdManagement: DisciplineProfile = {
  slug: 'phd-management-sciences',
  department: SLUG,
  status: 'draft',
  name: 'PhD in Management Sciences',
  shortName: 'Management Sciences (PhD)',
  badge: 'PhD',
  level: 'PhD',
  duration: '3 years',
  curriculumLede: 'This plan is illustrative: the department’s page names the PhD in Management Sciences but gives no course list or rules.',
  tagline: 'Original research in management.',
  summary: 'Coursework and a comprehensive examination, then a doctoral thesis on an original question in management, finance or marketing.',
  ...pictures('phd-management-sciences', ART, 'PhD in Management Sciences. Department of Management and Commerce, University of Swat.', 'Illustration for the PhD in Management Sciences'),
  about: [
    'The PhD in Management Sciences is the department’s doctoral degree. Most of its teachers hold a PhD in the subject, and the department supervises research in management, finance, marketing and human resources.',
    'The plan below is illustrative: coursework and an examination in the first year, then research and the thesis. The department has not checked this text.',
  ],
  whyStudy: [
    { icon: 'search', title: 'Your own question', text: 'Research that adds something new.' },
    { icon: 'users', title: 'Supervised by experts', text: 'Supervisors who hold doctorates in the subject.' },
    { icon: 'cap', title: 'Teach and lead research', text: 'Preparation for university posts.' },
    { icon: 'spark', title: 'Publish', text: 'Papers in journals and talks at conferences.' },
  ],
  outcomes: [
    'Identify a gap in the research and state an original question.',
    'Design and carry out a rigorous study.',
    'Write papers for publication.',
    'Defend a doctoral thesis.',
    'Teach and supervise at university level.',
  ],
  years: [
    year(1, ['Advanced Research Methods', 'Advanced Econometrics', 'Theory Seminar I'], ['Theory Seminar II', 'Specialised Course', 'Comprehensive Examination']),
    year(2, ['Research Proposal and Defence', 'Fieldwork or Data Collection I'], ['Fieldwork or Data Collection II', 'Analysis and Drafting']),
    year(3, ['Thesis Writing I', 'Publication Seminar'], ['Thesis Writing II', 'Thesis Defence']),
  ],
  tracks: [
    { icon: 'chart', title: 'Finance', text: 'Markets and corporate finance.' },
    { icon: 'globe', title: 'Marketing', text: 'Consumers and digital markets.' },
    { icon: 'users', title: 'Human resource management', text: 'People and organisations.' },
    { icon: 'rocket', title: 'Entrepreneurship', text: 'Ventures and innovation.' },
  ],
  skills: [
    { group: 'Research', items: ['Research design', 'Advanced statistics', 'Literature synthesis'] },
    { group: 'Writing', items: ['Journal articles', 'Thesis writing', 'Conference talks'] },
    { group: 'Professional', items: ['Teaching', 'Supervision', 'Research ethics'] },
  ],
  careers: [
    { icon: 'cap', title: 'University teacher', text: 'Teaching and research posts.' },
    { icon: 'search', title: 'Researcher', text: 'Think tanks, firms and agencies.' },
    { icon: 'briefcase', title: 'Senior adviser', text: 'Policy and management roles.' },
    { icon: 'book', title: 'Author', text: 'Papers and books.' },
  ],
  faq: [ADMISSION, LENGTH('the PhD', 'three years, in six semesters'), { q: 'Who supervises?', a: 'The department’s page lists teachers with doctorates in Management Sciences. It does not say who supervises or how many students each may take.' }, WHERE],
}

export const managementDegrees = [bsDigitalMarketing, bsBusinessAnalytics, bsAccountingFinance, bsIslamicBanking, mba, emba, msManagement, phdManagement]
