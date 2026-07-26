export const EntityStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  ARCHIVED: 'ARCHIVED',
} as const;

export type EntityStatusValue = (typeof EntityStatus)[keyof typeof EntityStatus];

export const TeamMemberStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;

export type TeamMemberStatusValue = (typeof TeamMemberStatus)[keyof typeof TeamMemberStatus];

export const TeamMemberRole = {
  LEAD: 'LEAD',
  MEMBER: 'MEMBER',
  CONTRIBUTOR: 'CONTRIBUTOR',
} as const;

export type TeamMemberRoleValue = (typeof TeamMemberRole)[keyof typeof TeamMemberRole];

export const CustomFieldType = {
  TEXT: 'TEXT',
  NUMBER: 'NUMBER',
  DATE: 'DATE',
  BOOLEAN: 'BOOLEAN',
  SELECT: 'SELECT',
  MULTI_SELECT: 'MULTI_SELECT',
} as const;

export type CustomFieldTypeValue = (typeof CustomFieldType)[keyof typeof CustomFieldType];

export const TaggableEntityType = {
  CLIENT_WORKSPACE: 'CLIENT_WORKSPACE',
  CLIENT: 'CLIENT',
  COMPANY: 'COMPANY',
  DEAL: 'DEAL',
  PROJECT: 'PROJECT',
  TASK: 'TASK',
  FILE: 'FILE',
  DELIVERABLE: 'DELIVERABLE',
  USER: 'USER',
  TEAM: 'TEAM',
  BUSINESS_UNIT: 'BUSINESS_UNIT',
} as const;

export type TaggableEntityTypeValue = (typeof TaggableEntityType)[keyof typeof TaggableEntityType];

export const CustomFieldEntityType = {
  CLIENT_WORKSPACE: 'CLIENT_WORKSPACE',
  CLIENT: 'CLIENT',
  COMPANY: 'COMPANY',
  DEAL: 'DEAL',
  PROJECT: 'PROJECT',
  TASK: 'TASK',
  BRIEF: 'BRIEF',
  USER: 'USER',
  TEAM: 'TEAM',
  BUSINESS_UNIT: 'BUSINESS_UNIT',
} as const;

export type CustomFieldEntityTypeValue =
  (typeof CustomFieldEntityType)[keyof typeof CustomFieldEntityType];

export const DEFAULT_POSITIONS = [
  { key: 'graphic_designer', name: 'Graphic Designer' },
  { key: 'video_editor', name: 'Video Editor' },
  { key: 'creative_director', name: 'Creative Director' },
  { key: 'moderator', name: 'Moderator' },
  { key: 'photographer', name: 'Photographer' },
  { key: 'account_manager', name: 'Account Manager' },
  { key: 'web_developer', name: 'Web Developer' },
  { key: 'manager', name: 'Manager' },
  { key: 'administrator', name: 'Administrator' },
] as const;

export const DEFAULT_BUSINESS_UNITS = [
  { key: 'marketing', name: 'Marketing' },
  { key: 'creative', name: 'Creative' },
  { key: 'production', name: 'Production' },
  { key: 'development', name: 'Development' },
  { key: 'sales', name: 'Sales' },
  { key: 'operations', name: 'Operations' },
] as const;

export const DEFAULT_DEPARTMENTS = [
  { key: 'design', name: 'Design', businessUnitKey: 'creative' },
  { key: 'video', name: 'Video', businessUnitKey: 'production' },
  { key: 'content', name: 'Content', businessUnitKey: 'marketing' },
  { key: 'engineering', name: 'Engineering', businessUnitKey: 'development' },
] as const;

export const DEFAULT_TEAMS = [
  { key: 'design_team', name: 'Design Team', businessUnitKey: 'creative' },
  { key: 'video_team', name: 'Video Team', businessUnitKey: 'production' },
  { key: 'development_team', name: 'Development Team', businessUnitKey: 'development' },
  { key: 'content_team', name: 'Content Team', businessUnitKey: 'marketing' },
  { key: 'moderation_team', name: 'Moderation Team', businessUnitKey: 'operations' },
  { key: 'photography_team', name: 'Photography Team', businessUnitKey: 'creative' },
] as const;
