import * as migration_20261106_113628_initial from './20261106_113628_initial';
import * as migration_20261109_013938_p3a_governance from './20261109_013938_p3a_governance';
import * as migration_20261109_115039_p3b_governed_collections from './20261109_115039_p3b_governed_collections';
import * as migration_20261109_170317_p3c_lifecycle from './20261109_170317_p3c_lifecycle';
import * as migration_20261110_021434_p3d_post_types from './20261110_021434_p3d_post_types';
import * as migration_20261110_023005_p3e_organisation from './20261110_023005_p3e_organisation';
import * as migration_20261111_014816_p3f_media_rules from './20261111_014816_p3f_media_rules';
import * as migration_20261111_102441_p3h_seo_search_redirects from './20261111_102441_p3h_seo_search_redirects';
import * as migration_20261118_014656_p3s_verified_by from './20261118_014656_p3s_verified_by';
import * as migration_20261119_021305_p3t_media_storage_fields from './20261119_021305_p3t_media_storage_fields';
import * as migration_20261120_015808_p3x_post_fields from './20261120_015808_p3x_post_fields';
import * as migration_20261120_064238_p3y_programme_apply_link from './20261120_064238_p3y_programme_apply_link';
import * as migration_20261121_060522_p3aa_review_note from './20261121_060522_p3aa_review_note';
import * as migration_20261121_205706_p3z_home_content from './20261121_205706_p3z_home_content';
import * as migration_20261121_211308_p3ad_department_page_content from './20261121_211308_p3ad_department_page_content';
import * as migration_20261122_080522_p3ae_programme_page_content from './20261122_080522_p3ae_programme_page_content';
import * as migration_20261122_094108_p3ah_coordinator_programmes from './20261122_094108_p3ah_coordinator_programmes';
import * as migration_20261127_021657_home_colours from './20261127_021657_home_colours';
import * as migration_20261127_065030_home_admissions_portals from './20261127_065030_home_admissions_portals';
import * as migration_20261127_130022_home_leadership from './20261127_130022_home_leadership';
import * as migration_20261128_053758_home_leadership_photo from './20261128_053758_home_leadership_photo';
import * as migration_20261128_061635_home_hero_text from './20261128_061635_home_hero_text';
import * as migration_20261128_100553_home_footer_topbar from './20261128_100553_home_footer_topbar';
import * as migration_20261128_101050_people_profile_fields from './20261128_101050_people_profile_fields';
import * as migration_20261128_103128_alumni_on_academic_pages from './20261128_103128_alumni_on_academic_pages';
import * as migration_20261128_113232_home_navigation from './20261128_113232_home_navigation';
import * as migration_20261129_020148_home_alumni from './20261129_020148_home_alumni';
import * as migration_20261129_022751_home_alumni_pages from './20261129_022751_home_alumni_pages';
import * as migration_20261129_072208_news_links_to_department_programme from './20261129_072208_news_links_to_department_programme';
import * as migration_20261129_111951_emergency_banner from './20261129_111951_emergency_banner';
import * as migration_20261130_072957_special_days from './20261130_072957_special_days';
import * as migration_20261201_014215_special_days_splash from './20261201_014215_special_days_splash';
import * as migration_20261201_143526_admissions_opens from './20261201_143526_admissions_opens';
import * as migration_20261201_144557_campus_status from './20261201_144557_campus_status';
import * as migration_20261202_015513_pinned_notices from './20261202_015513_pinned_notices';
import * as migration_20261203_092806_admissions_contact from './20261203_092806_admissions_contact';
import * as migration_20261203_194100_accounts_pages from './20261203_194100_accounts_pages';
import * as migration_20261204_124118_calculators from './20261204_124118_calculators';
import * as migration_20261205_071006_search_body_text from './20261205_071006_search_body_text';
import * as migration_20261205_071718_office_page_content from './20261205_071718_office_page_content';
import * as migration_20261205_185158_home_background_colour from './20261205_185158_home_background_colour';
import * as migration_20261206_053337_home_card_colour from './20261206_053337_home_card_colour';
import * as migration_20261206_061327_faculty_articles from './20261206_061327_faculty_articles';
import * as migration_20261206_123632_articles_search from './20261206_123632_articles_search';
import * as migration_20261206_173725_page_colours from './20261206_173725_page_colours';
import * as migration_20261207_071420_articles_cms_controls from './20261207_071420_articles_cms_controls';
import * as migration_20261207_122726_articles_pin_picture from './20261207_122726_articles_pin_picture';
import * as migration_20261208_021225_home_layout from './20261208_021225_home_layout';
import * as migration_20261209_020436_p3br_page_stats_head from './20261209_020436_p3br_page_stats_head';
import * as migration_20261209_020922_p3bs_page_team from './20261209_020922_p3bs_page_team';

export const migrations = [
  {
    up: migration_20261106_113628_initial.up,
    down: migration_20261106_113628_initial.down,
    name: '20261106_113628_initial',
  },
  {
    up: migration_20261109_013938_p3a_governance.up,
    down: migration_20261109_013938_p3a_governance.down,
    name: '20261109_013938_p3a_governance',
  },
  {
    up: migration_20261109_115039_p3b_governed_collections.up,
    down: migration_20261109_115039_p3b_governed_collections.down,
    name: '20261109_115039_p3b_governed_collections',
  },
  {
    up: migration_20261109_170317_p3c_lifecycle.up,
    down: migration_20261109_170317_p3c_lifecycle.down,
    name: '20261109_170317_p3c_lifecycle',
  },
  {
    up: migration_20261110_021434_p3d_post_types.up,
    down: migration_20261110_021434_p3d_post_types.down,
    name: '20261110_021434_p3d_post_types',
  },
  {
    up: migration_20261110_023005_p3e_organisation.up,
    down: migration_20261110_023005_p3e_organisation.down,
    name: '20261110_023005_p3e_organisation',
  },
  {
    up: migration_20261111_014816_p3f_media_rules.up,
    down: migration_20261111_014816_p3f_media_rules.down,
    name: '20261111_014816_p3f_media_rules',
  },
  {
    up: migration_20261111_102441_p3h_seo_search_redirects.up,
    down: migration_20261111_102441_p3h_seo_search_redirects.down,
    name: '20261111_102441_p3h_seo_search_redirects',
  },
  {
    up: migration_20261118_014656_p3s_verified_by.up,
    down: migration_20261118_014656_p3s_verified_by.down,
    name: '20261118_014656_p3s_verified_by',
  },
  {
    up: migration_20261119_021305_p3t_media_storage_fields.up,
    down: migration_20261119_021305_p3t_media_storage_fields.down,
    name: '20261119_021305_p3t_media_storage_fields',
  },
  {
    up: migration_20261120_015808_p3x_post_fields.up,
    down: migration_20261120_015808_p3x_post_fields.down,
    name: '20261120_015808_p3x_post_fields',
  },
  {
    up: migration_20261120_064238_p3y_programme_apply_link.up,
    down: migration_20261120_064238_p3y_programme_apply_link.down,
    name: '20261120_064238_p3y_programme_apply_link',
  },
  {
    up: migration_20261121_060522_p3aa_review_note.up,
    down: migration_20261121_060522_p3aa_review_note.down,
    name: '20261121_060522_p3aa_review_note',
  },
  {
    up: migration_20261121_205706_p3z_home_content.up,
    down: migration_20261121_205706_p3z_home_content.down,
    name: '20261121_205706_p3z_home_content',
  },
  {
    up: migration_20261121_211308_p3ad_department_page_content.up,
    down: migration_20261121_211308_p3ad_department_page_content.down,
    name: '20261121_211308_p3ad_department_page_content',
  },
  {
    up: migration_20261122_080522_p3ae_programme_page_content.up,
    down: migration_20261122_080522_p3ae_programme_page_content.down,
    name: '20261122_080522_p3ae_programme_page_content',
  },
  {
    up: migration_20261122_094108_p3ah_coordinator_programmes.up,
    down: migration_20261122_094108_p3ah_coordinator_programmes.down,
    name: '20261122_094108_p3ah_coordinator_programmes',
  },
  {
    up: migration_20261127_021657_home_colours.up,
    down: migration_20261127_021657_home_colours.down,
    name: '20261127_021657_home_colours',
  },
  {
    up: migration_20261127_065030_home_admissions_portals.up,
    down: migration_20261127_065030_home_admissions_portals.down,
    name: '20261127_065030_home_admissions_portals',
  },
  {
    up: migration_20261127_130022_home_leadership.up,
    down: migration_20261127_130022_home_leadership.down,
    name: '20261127_130022_home_leadership',
  },
  {
    up: migration_20261128_053758_home_leadership_photo.up,
    down: migration_20261128_053758_home_leadership_photo.down,
    name: '20261128_053758_home_leadership_photo',
  },
  {
    up: migration_20261128_061635_home_hero_text.up,
    down: migration_20261128_061635_home_hero_text.down,
    name: '20261128_061635_home_hero_text',
  },
  {
    up: migration_20261128_100553_home_footer_topbar.up,
    down: migration_20261128_100553_home_footer_topbar.down,
    name: '20261128_100553_home_footer_topbar',
  },
  {
    up: migration_20261128_101050_people_profile_fields.up,
    down: migration_20261128_101050_people_profile_fields.down,
    name: '20261128_101050_people_profile_fields',
  },
  {
    up: migration_20261128_103128_alumni_on_academic_pages.up,
    down: migration_20261128_103128_alumni_on_academic_pages.down,
    name: '20261128_103128_alumni_on_academic_pages',
  },
  {
    up: migration_20261128_113232_home_navigation.up,
    down: migration_20261128_113232_home_navigation.down,
    name: '20261128_113232_home_navigation',
  },
  {
    up: migration_20261129_020148_home_alumni.up,
    down: migration_20261129_020148_home_alumni.down,
    name: '20261129_020148_home_alumni',
  },
  {
    up: migration_20261129_022751_home_alumni_pages.up,
    down: migration_20261129_022751_home_alumni_pages.down,
    name: '20261129_022751_home_alumni_pages',
  },
  {
    up: migration_20261129_072208_news_links_to_department_programme.up,
    down: migration_20261129_072208_news_links_to_department_programme.down,
    name: '20261129_072208_news_links_to_department_programme',
  },
  {
    up: migration_20261129_111951_emergency_banner.up,
    down: migration_20261129_111951_emergency_banner.down,
    name: '20261129_111951_emergency_banner',
  },
  {
    up: migration_20261130_072957_special_days.up,
    down: migration_20261130_072957_special_days.down,
    name: '20261130_072957_special_days',
  },
  {
    up: migration_20261201_014215_special_days_splash.up,
    down: migration_20261201_014215_special_days_splash.down,
    name: '20261201_014215_special_days_splash',
  },
  {
    up: migration_20261201_143526_admissions_opens.up,
    down: migration_20261201_143526_admissions_opens.down,
    name: '20261201_143526_admissions_opens',
  },
  {
    up: migration_20261201_144557_campus_status.up,
    down: migration_20261201_144557_campus_status.down,
    name: '20261201_144557_campus_status',
  },
  {
    up: migration_20261202_015513_pinned_notices.up,
    down: migration_20261202_015513_pinned_notices.down,
    name: '20261202_015513_pinned_notices',
  },
  {
    up: migration_20261203_092806_admissions_contact.up,
    down: migration_20261203_092806_admissions_contact.down,
    name: '20261203_092806_admissions_contact',
  },
  {
    up: migration_20261203_194100_accounts_pages.up,
    down: migration_20261203_194100_accounts_pages.down,
    name: '20261203_194100_accounts_pages',
  },
  {
    up: migration_20261204_124118_calculators.up,
    down: migration_20261204_124118_calculators.down,
    name: '20261204_124118_calculators',
  },
  {
    up: migration_20261205_071006_search_body_text.up,
    down: migration_20261205_071006_search_body_text.down,
    name: '20261205_071006_search_body_text',
  },
  {
    up: migration_20261205_071718_office_page_content.up,
    down: migration_20261205_071718_office_page_content.down,
    name: '20261205_071718_office_page_content',
  },
  {
    up: migration_20261205_185158_home_background_colour.up,
    down: migration_20261205_185158_home_background_colour.down,
    name: '20261205_185158_home_background_colour',
  },
  {
    up: migration_20261206_053337_home_card_colour.up,
    down: migration_20261206_053337_home_card_colour.down,
    name: '20261206_053337_home_card_colour',
  },
  {
    up: migration_20261206_061327_faculty_articles.up,
    down: migration_20261206_061327_faculty_articles.down,
    name: '20261206_061327_faculty_articles',
  },
  {
    up: migration_20261206_123632_articles_search.up,
    down: migration_20261206_123632_articles_search.down,
    name: '20261206_123632_articles_search',
  },
  {
    up: migration_20261206_173725_page_colours.up,
    down: migration_20261206_173725_page_colours.down,
    name: '20261206_173725_page_colours',
  },
  {
    up: migration_20261207_071420_articles_cms_controls.up,
    down: migration_20261207_071420_articles_cms_controls.down,
    name: '20261207_071420_articles_cms_controls',
  },
  {
    up: migration_20261207_122726_articles_pin_picture.up,
    down: migration_20261207_122726_articles_pin_picture.down,
    name: '20261207_122726_articles_pin_picture',
  },
  {
    up: migration_20261208_021225_home_layout.up,
    down: migration_20261208_021225_home_layout.down,
    name: '20261208_021225_home_layout',
  },
  {
    up: migration_20261209_020436_p3br_page_stats_head.up,
    down: migration_20261209_020436_p3br_page_stats_head.down,
    name: '20261209_020436_p3br_page_stats_head',
  },
  {
    up: migration_20261209_020922_p3bs_page_team.up,
    down: migration_20261209_020922_p3bs_page_team.down,
    name: '20261209_020922_p3bs_page_team'
  },
];
