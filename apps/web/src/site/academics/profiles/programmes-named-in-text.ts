import type { DisciplineProfile } from '../types'

import { SLUG as ENVIRONMENTAL } from './departments/environmental-sciences'
import { year } from './core'
import { SLUG as BIOTECH } from './sciences/biotechnology'
import { pictures, scienceFaq } from './sciences/core'
import { SLUG as ZOOLOGY } from './sciences/zoology'

/* Three programmes that a department page names in its text but that had no page of their own: BS Forensic Sciences (Biotechnology, Genetics, Forensic and
   Microbiology), BS Fisheries (Zoology) and the one-year postgraduate Diploma in Geomatics (GIS and RS) (Environmental Sciences).
   FROM THE UNIVERSITY'S PAGES, read 2026-11-06 (saved copies on the owner's Drive): the three names; that BS Fisheries runs four years like BS Zoology; that the
   diploma is one year and is about GIS and RS. No page gives an eligibility rule, fee, seat number or course list for them, so each page is `draft` and its study
   plan, outcomes, careers and questions are illustrative text for the template that the department has not checked. Replace them, then set `reviewed`. */

const LEDE = 'This study plan is illustrative: the department’s page names the degree but gives no course list. Elective courses are chosen from the tracks below.'
const ADMISSION = { q: 'What do I need to apply?', a: 'The department’s page names this programme but gives no entry requirement; the merit criteria are announced with each intake on the admissions page.' }

export const bsForensic: DisciplineProfile = {
  slug: 'bs-forensic-sciences',
  department: BIOTECH,
  status: 'draft',
  name: 'BS Forensic Sciences',
  shortName: 'Forensic Sciences',
  curriculumLede: LEDE,
  tagline: 'Let the evidence speak.',
  summary: 'Biology, chemistry and the law applied to evidence: DNA, fingerprints, toxicology and the crime scene, over four years.',
  ...pictures('bs-forensic-sciences', BIOTECH, 'BS Forensic Sciences. Department of Biotechnology, Genetics, Forensic and Microbiology, University of Swat.', 'Illustration for BS Forensic Sciences'),
  about: [
    'The BS in Forensic Sciences teaches how scientists examine evidence: DNA and other biological samples, drugs and poisons, fingerprints and marks, and the scene itself. The Department of Forensic Science joined the Department of Biotechnology, Genetics, Forensic and Microbiology in December 2022, and the department’s page lists this degree.',
    'Students learn the science in the laboratory, the rules for handling and reporting evidence, and how to give it in court. This text is illustrative and has not been checked by the department.',
  ],
  whyStudy: [
    { icon: 'search', title: 'Science with a purpose', text: 'Laboratory methods used to answer questions about a case.' },
    { icon: 'flask', title: 'Hands-on laboratories', text: 'DNA, chemistry and microscopy from the early years.' },
    { icon: 'shield', title: 'Law and ethics', text: 'How evidence is collected, kept and presented.' },
    { icon: 'users', title: 'A small, close field', text: 'Few graduates, many needs in laboratories and services.' },
  ],
  outcomes: [
    'Collect, label and preserve physical and biological evidence.',
    'Apply DNA, chemical and microscopic methods to samples.',
    'Interpret results and state their limits.',
    'Write a laboratory report that can be read in court.',
    'Explain the rules of evidence and the ethics of the work.',
    'Carry out and report a research project.',
  ],
  years: [
    year(1, ['Introduction to Forensic Science', 'General Biology', 'General Chemistry', 'Functional English', 'Islamic Studies'], ['Cell Biology', 'Organic Chemistry', 'Statistics', 'Expository Writing', 'Pakistan Studies']),
    year(2, ['Genetics', 'Analytical Chemistry', 'Criminal Law and Evidence', 'Crime Scene Investigation', 'Computer Applications'], ['Molecular Biology', 'Instrumental Analysis', 'Fingerprints and Impressions', 'Forensic Photography', 'Research Methods']),
    year(3, ['Forensic DNA Analysis', 'Forensic Toxicology', 'Forensic Biology', 'Questioned Documents', 'Elective I'], ['Forensic Chemistry', 'Digital Evidence Basics', 'Expert Testimony', 'Elective II', 'Internship']),
    year(4, ['Quality Assurance in the Laboratory', 'Elective III', 'Elective IV', 'Research Project I'], ['Forensic Anthropology and Pathology', 'Elective V', 'Seminar', 'Research Project II']),
  ],
  tracks: [
    { icon: 'flask', title: 'DNA and biology', text: 'Samples, profiles and heredity.' },
    { icon: 'gear', title: 'Chemistry and toxicology', text: 'Drugs, poisons and trace evidence.' },
    { icon: 'search', title: 'Scene and impressions', text: 'Crime scenes, fingerprints and documents.' },
    { icon: 'shield', title: 'Law and testimony', text: 'Evidence rules and giving evidence.' },
  ],
  skills: [
    { group: 'Laboratory', items: ['DNA extraction', 'Chromatography', 'Microscopy', 'Evidence handling'] },
    { group: 'Analysis', items: ['Interpreting results', 'Statistics', 'Case notes'] },
    { group: 'Professional', items: ['Report writing', 'Giving evidence', 'Ethics', 'Teamwork'] },
  ],
  careers: [
    { icon: 'flask', title: 'Forensic laboratory scientist', text: 'Public and private forensic laboratories.' },
    { icon: 'search', title: 'Crime scene examiner', text: 'Police and investigation services.' },
    { icon: 'shield', title: 'Quality or compliance officer', text: 'Laboratories and regulators.' },
    { icon: 'cap', title: 'Teacher or researcher', text: 'MPhil, PhD and teaching.' },
    { icon: 'users', title: 'Expert adviser', text: 'Supporting courts and agencies.' },
  ],
  faq: [ADMISSION, ...scienceFaq('Forensic Sciences', 4)],
}

export const bsFisheries: DisciplineProfile = {
  slug: 'bs-fisheries',
  department: ZOOLOGY,
  status: 'draft',
  name: 'BS Fisheries',
  shortName: 'Fisheries',
  curriculumLede: LEDE,
  tagline: 'Fish, rivers and the people who depend on them.',
  summary: 'The biology of fish, their waters and their farming, with field work on the rivers and streams of the north, over four years.',
  ...pictures('bs-fisheries', ZOOLOGY, 'BS Fisheries. Department of Zoology, University of Swat.', 'Illustration for BS Fisheries'),
  about: [
    'The BS in Fisheries is one of the two four-year degrees that the Department of Zoology’s page lists with its BS in Zoology. It teaches the biology of fish, the health of rivers and ponds, and how fish are caught, farmed and kept.',
    'Students work in the fisheries and aquatic biology laboratory and in the field on the rivers and streams of the region. This text is illustrative and has not been checked by the department.',
  ],
  whyStudy: [
    { icon: 'globe', title: 'Rivers on the doorstep', text: 'Mountain streams and rivers as a classroom.' },
    { icon: 'flask', title: 'Science with a use', text: 'Fish biology, water quality and aquaculture.' },
    { icon: 'briefcase', title: 'Food and livelihoods', text: 'Fish farming and fisheries management.' },
    { icon: 'shield', title: 'Care for waters', text: 'Conservation of fish and their habitats.' },
  ],
  outcomes: [
    'Identify local fish and describe their biology.',
    'Measure and judge the quality of water in a river or pond.',
    'Plan and run a small fish farm.',
    'Assess a fish population with field methods.',
    'Prepare, store and handle fish products safely.',
    'Carry out and report a research project.',
  ],
  years: [
    year(1, ['Introduction to Fisheries', 'General Zoology', 'General Chemistry', 'Functional English', 'Islamic Studies'], ['Aquatic Ecology', 'Cell Biology', 'Statistics', 'Expository Writing', 'Pakistan Studies']),
    year(2, ['Fish Biology', 'Limnology', 'Fish Anatomy and Physiology', 'Biochemistry', 'Computer Applications'], ['Fish Taxonomy', 'Water Quality Management', 'Fish Nutrition', 'Genetics', 'Research Methods']),
    year(3, ['Aquaculture', 'Fish Diseases and Health', 'Fisheries Management', 'Fish Breeding and Hatchery', 'Elective I'], ['Capture Fisheries', 'Fish Processing and Quality', 'Environmental Impact Assessment', 'Elective II', 'Internship']),
    year(4, ['Aquaculture and Fisheries Management', 'Elective III', 'Elective IV', 'Research Project I'], ['Fisheries Economics and Marketing', 'Elective V', 'Seminar', 'Research Project II']),
  ],
  tracks: [
    { icon: 'globe', title: 'Aquatic ecology', text: 'Rivers, lakes and their life.' },
    { icon: 'flask', title: 'Fish biology and health', text: 'Anatomy, growth and disease.' },
    { icon: 'briefcase', title: 'Aquaculture', text: 'Hatcheries, ponds and feed.' },
    { icon: 'chart', title: 'Management and markets', text: 'Catch, quality and trade.' },
  ],
  skills: [
    { group: 'Field and laboratory', items: ['Fish identification', 'Water testing', 'Sampling', 'Microscopy'] },
    { group: 'Practice', items: ['Pond management', 'Hatchery work', 'Fish handling'] },
    { group: 'Professional', items: ['Report writing', 'Teamwork', 'Conservation ethics'] },
  ],
  careers: [
    { icon: 'globe', title: 'Fisheries officer', text: 'Government fisheries departments.' },
    { icon: 'briefcase', title: 'Fish farmer or hatchery manager', text: 'Running farms and hatcheries.' },
    { icon: 'flask', title: 'Aquatic biologist', text: 'Research and monitoring.' },
    { icon: 'shield', title: 'Conservation officer', text: 'Wildlife and environment bodies.' },
    { icon: 'cap', title: 'Teacher or researcher', text: 'MSc, MPhil and teaching.' },
  ],
  faq: [
    ADMISSION,
    { q: 'How long is the programme?', a: 'The Department of Zoology’s page says the BS in Zoology and the BS in Fisheries both run four years, in eight semesters. The study plan shown is a draft; the department confirms the approved scheme of studies for each intake.' },
    { q: 'How does it differ from BS Zoology?', a: 'The BS in Zoology covers animals in general. The BS in Fisheries concentrates on fish, their waters and their farming.' },
    { q: 'Where can I read the admission rules?', a: 'The admissions portal opens when an intake is announced, and merit lists are published on the university notices page.' },
  ],
}

export const pgdGeomatics: DisciplineProfile = {
  slug: 'pg-diploma-geomatics',
  department: ENVIRONMENTAL,
  status: 'draft',
  name: 'Postgraduate Diploma in Geomatics (GIS and RS)',
  shortName: 'Geomatics',
  badge: 'PG Diploma',
  level: 'PG Diploma',
  duration: '1 year',
  curriculumLede: 'This study plan is illustrative: the department’s page names the diploma but gives no course list.',
  tagline: 'Maps, satellites and spatial data in one year.',
  summary: 'A one-year postgraduate diploma in geographic information systems (GIS) and remote sensing (RS), for graduates who want to map and measure the land.',
  ...pictures('pg-diploma-geomatics', ENVIRONMENTAL, 'Postgraduate Diploma in Geomatics. Department of Environmental Sciences, University of Swat.', 'Illustration for the Postgraduate Diploma in Geomatics'),
  about: [
    'The Department of Environmental Sciences’ page lists a one-year postgraduate diploma in Geomatics (GIS and RS). Geomatics is the work of collecting, storing and analysing information about places: with maps, satellite images, GPS and spatial databases.',
    'The plan below is illustrative: two semesters of courses and practical work, ending with a small project on a real place. The department has not checked this text.',
  ],
  whyStudy: [
    { icon: 'globe', title: 'One year', text: 'A short route to a working skill.' },
    { icon: 'chart', title: 'Used everywhere', text: 'Planning, farming, water, forests, hazards and health all use maps.' },
    { icon: 'database', title: 'Hands-on with data', text: 'Software, satellite images and field GPS.' },
    { icon: 'briefcase', title: 'For graduates of many subjects', text: 'Add spatial skills to a degree you already have.' },
  ],
  outcomes: [
    'Explain how a map, a coordinate system and a projection work.',
    'Collect and edit spatial data with GPS and in a GIS.',
    'Interpret and classify a satellite image.',
    'Carry out a spatial analysis for a planning question.',
    'Make a clear map and report.',
  ],
  years: [
    year(1, ['Principles of Geomatics', 'Cartography and Map Design', 'Introduction to GIS', 'Introduction to Remote Sensing', 'Spatial Statistics'], ['Spatial Databases', 'Digital Image Processing', 'GIS Analysis and Modelling', 'GPS and Field Survey', 'Geomatics Project']),
  ],
  tracks: [
    { icon: 'globe', title: 'GIS', text: 'Layers, databases and analysis.' },
    { icon: 'search', title: 'Remote sensing', text: 'Satellite and drone images.' },
    { icon: 'chart', title: 'Spatial analysis', text: 'Patterns, models and maps.' },
    { icon: 'gear', title: 'Field survey', text: 'GPS and data collection.' },
  ],
  skills: [
    { group: 'Technical', items: ['GIS software', 'Image classification', 'GPS surveying', 'Spatial databases'] },
    { group: 'Analysis', items: ['Spatial statistics', 'Change detection', 'Suitability mapping'] },
    { group: 'Professional', items: ['Map design', 'Report writing', 'Teamwork'] },
  ],
  careers: [
    { icon: 'globe', title: 'GIS analyst', text: 'Government, firms and NGOs.' },
    { icon: 'search', title: 'Remote sensing analyst', text: 'Mapping land, crops, forests and water.' },
    { icon: 'shield', title: 'Hazard and planning analyst', text: 'Mapping floods, slopes and settlements.' },
    { icon: 'briefcase', title: 'Survey or mapping technician', text: 'Field and office mapping work.' },
    { icon: 'cap', title: 'Further study', text: 'MS or MPhil in a related subject.' },
  ],
  faq: [
    { q: 'What do I need to apply?', a: 'The department’s page names the diploma but gives no entry requirement; the criteria are announced with each intake on the admissions page.' },
    { q: 'How long is the programme?', a: 'The department’s page says the diploma is one year. The study plan shown is a draft; the department confirms the approved scheme of studies for each intake.' },
    { q: 'What do GIS and RS mean?', a: 'GIS is geographic information systems, software for storing and analysing data about places. RS is remote sensing, the study of the land from satellites, aircraft or drones.' },
    { q: 'Where can I read the admission rules?', a: 'The admissions portal opens when an intake is announced, and merit lists are published on the university notices page.' },
  ],
}
