export type UserRole = 'ADMIN' | 'STAFF' | 'VIEWER';

export type TrackingMethod = 'INDIVIDUAL' | 'SET' | 'GROUP';

export type AssetCondition = 'BAIK' | 'RUSAK_RINGAN' | 'RUSAK_BERAT' | 'TIDAK_LAYAK';

export type AssetStatus =
  | 'AKTIF'
  | 'CADANGAN'
  | 'PERBAIKAN'
  | 'DIPINJAM'
  | 'NONAKTIF'
  | 'DIHAPUSBUKUKAN';

export interface AssetRecord {
  ASSET_ID: string;
  ASSET_CODE: string;
  ASSET_NAME: string;
  CATEGORY_ID: string;
  SUBCATEGORY_ID: string;
  TRACKING_METHOD: TrackingMethod;
  QUANTITY: string;
  UNIT: string;
  ACQUISITION_DATE: string;
  ACQUISITION_PRICE: string;
  LOCATION_ID: string;
  DEPARTMENT_ID: string;
  EMPLOYEE_ID: string;
  ASSET_CONDITION: string;
  ASSET_STATUS: string;
  NOTES: string;
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface CategoryRecord {
  CATEGORY_ID: string;
  CATEGORY_CODE: string;
  CATEGORY_NAME: string;
  SPEC_SHEET_NAME: string;
  DESCRIPTION: string;
  IS_ACTIVE: string;
  SORT_ORDER: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface SubcategoryRecord {
  SUBCATEGORY_ID: string;
  CATEGORY_ID: string;
  SUBCATEGORY_CODE: string;
  SUBCATEGORY_NAME: string;
  IS_ACTIVE: string;
  SORT_ORDER: string;
  CREATED_AT?: string;
  CREATED_BY?: string;
  UPDATED_AT?: string;
  UPDATED_BY?: string;
}

export interface LocationRecord {
  LOCATION_ID: string;
  LOCATION_CODE: string;
  LOCATION_NAME: string;
  LOCATION_TYPE: string;
  PARENT_LOCATION_ID: string;
  ADDRESS: string;
  PROVINCE: string;
  CITY_REGENCY: string;
  DISTRICT: string;
  VILLAGE: string;
  BUILDING: string;
  FLOOR: string;
  ROOM_AREA: string;
  NOTES: string;
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface DepartmentRecord {
  DEPARTMENT_ID: string;
  DEPARTMENT_CODE: string;
  DEPARTMENT_NAME: string;
  PARENT_DEPARTMENT_ID: string;
  DESCRIPTION: string;
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface AssetStatusRecord {
  STATUS_ID: string;
  STATUS_CODE: string;
  STATUS_NAME: string;
  DESCRIPTION: string;
  SORT_ORDER: string;
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface AssetConditionRecord {
  CONDITION_ID: string;
  CONDITION_CODE: string;
  CONDITION_NAME: string;
  DESCRIPTION: string;
  SORT_ORDER: string;
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface EmployeeRecord {
  EMPLOYEE_ID: string;
  EMPLOYEE_CODE: string;
  EMPLOYEE_NAME: string;
  DEPARTMENT_ID: string;
  POSITION: string;
  EMPLOYMENT_STATUS: string;
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface UserRecord {
  USER_ID: string;
  USERNAME: string;
  EMPLOYEE_ID: string;
  USER_STATUS: string; // Supports role mapping e.g. ADMIN | STAFF | VIEWER
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface AssetRelationRecord {
  RELATION_ID: string;
  PARENT_ASSET_ID: string;
  CHILD_ASSET_ID: string;
  RELATION_TYPE: string;
  QUANTITY: string;
  EFFECTIVE_DATE: string;
  END_DATE: string;
  RELATION_STATUS: string;
  NOTES: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface AssetDocumentRecord {
  DOCUMENT_ID: string;
  ASSET_ID: string;
  DOCUMENT_TYPE: string;
  DOCUMENT_NAME: string;
  DOCUMENT_NUMBER: string;
  ISSUER: string;
  ISSUE_DATE: string;
  EXPIRY_DATE: string;
  VERIFICATION_STATUS: string;
  DOCUMENT_FILE_URL: string;
  NOTES: string;
  IS_ACTIVE: string;
  CREATED_AT: string;
  CREATED_BY: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface AssetPhotoRecord {
  PHOTO_ID: string;
  ASSET_ID: string;
  PHOTO_TYPE: string;
  PHOTO_FILE_URL: string;
  PHOTO_DESCRIPTION: string;
  UPLOAD_DATE: string;
  UPLOADED_BY: string;
  IS_PRIMARY: string;
  IS_ACTIVE: string;
  NOTES: string;
}

export interface AssetHistoryRecord {
  HISTORY_ID: string;
  ASSET_ID: string;
  ACTION_TYPE: string;
  FIELD_NAME: string;
  OLD_VALUE: string;
  NEW_VALUE: string;
  CHANGE_REASON: string;
  CHANGED_AT: string;
  CHANGED_BY: string;
}

export interface AssetLocationHistoryRecord {
  LOCATION_HISTORY_ID: string;
  ASSET_ID: string;
  FROM_LOCATION_ID: string;
  TO_LOCATION_ID: string;
  EFFECTIVE_DATE: string;
  END_DATE: string;
  CHANGE_REASON: string;
  NOTES: string;
  CREATED_AT: string;
  CREATED_BY: string;
}

export interface AssetAssignmentHistoryRecord {
  ASSIGNMENT_HISTORY_ID: string;
  ASSET_ID: string;
  FROM_EMPLOYEE_ID: string;
  TO_EMPLOYEE_ID: string;
  FROM_DEPARTMENT_ID: string;
  TO_DEPARTMENT_ID: string;
  EFFECTIVE_DATE: string;
  END_DATE: string;
  CHANGE_REASON: string;
  NOTES: string;
  CREATED_AT: string;
  CREATED_BY: string;
}

export interface AssetStatusHistoryRecord {
  STATUS_HISTORY_ID: string;
  ASSET_ID: string;
  OLD_STATUS: string;
  NEW_STATUS: string;
  EFFECTIVE_DATE: string;
  CHANGE_REASON: string;
  NOTES: string;
  CREATED_AT: string;
  CREATED_BY: string;
}

export type SpecRecord = Record<string, string>;

export interface CompanyProfile {
  APP_NAME: string;
  COMPANY_NAME: string;
  COMPANY_LEGAL_NAME?: string;
  COMPANY_CODE: string;
  INDUSTRY: string;
  TAX_ID_NPWP: string;
  ADDRESS: string;
  CITY_PROVINCE: string;
  PHONE: string;
  EMAIL: string;
  WEBSITE: string;
  LOGO_URL: string;
  QR_LABEL_HEADER: string;
  ASSET_CODE_PREFIX: string;
  TIMEZONE: string;
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export type PermissionKey =
  | 'dashboard_view'
  | 'alerts_view'
  | 'assets_view'
  | 'assets_write'
  | 'assets_mutate'
  | 'documents_manage'
  | 'photos_manage'
  | 'qr_access'
  | 'master_manage'
  | 'history_view'
  | 'excel_export'
  | 'excel_import'
  | 'settings_manage';

export type RolePermissionsMap = Record<UserRole, Record<PermissionKey, boolean>>;

export type CredentialResetStatus = 'NONE' | 'REQUESTED' | 'TEMP_ISSUED';

export interface UserCredentialRecord {
  USER_ID: string;
  EMAIL: string;
  DISPLAY_NAME: string;
  PASSWORD_HASH: string;
  RESET_STATUS: string; // NONE | REQUESTED | TEMP_ISSUED
  RESET_REQUESTED_AT: string;
  RESET_NOTE: string;
  MUST_CHANGE_PASSWORD: string; // True | False
  UPDATED_AT: string;
  UPDATED_BY: string;
}

export interface ActiveAppSession {
  authType: 'local_password' | 'google' | 'sheets_email';
  userId: string;
  email: string; // stores username or email identifier
  displayName: string;
  role?: UserRole;
  photoURL?: string;
  mustChangePassword?: boolean;
  sessionToken?: string;
}

export type IntegrationConnectionMode = 'script' | 'oauth' | 'local';

export interface IntegrationSettingsSummary {
  connectionMode: IntegrationConnectionMode;
  scriptUrl: string;
  hasScriptToken: boolean;
  maskedToken: string;
  spreadsheetId: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
  scriptConfigured: boolean;
  envManaged: boolean;
  envUrlMismatch?: boolean;
}

export interface DatabaseState {
  ASSETS: AssetRecord[];
  ASSET_CATEGORIES: CategoryRecord[];
  ASSET_SUBCATEGORIES: SubcategoryRecord[];
  ASSET_LOCATIONS: LocationRecord[];
  DEPARTMENTS: DepartmentRecord[];
  ASSET_STATUSES: AssetStatusRecord[];
  ASSET_CONDITIONS: AssetConditionRecord[];
  EMPLOYEES: EmployeeRecord[];
  USERS: UserRecord[];
  USER_CREDENTIALS: UserCredentialRecord[];
  ASSET_RELATIONS: AssetRelationRecord[];
  ASSET_DOCUMENTS: AssetDocumentRecord[];
  ASSET_PHOTOS: AssetPhotoRecord[];
  ASSET_HISTORY: AssetHistoryRecord[];
  ASSET_LOCATION_HISTORY: AssetLocationHistoryRecord[];
  ASSET_ASSIGNMENT_HISTORY: AssetAssignmentHistoryRecord[];
  ASSET_STATUS_HISTORY: AssetStatusHistoryRecord[];
  COMPANY_PROFILE: CompanyProfile;
  ROLE_PERMISSIONS: RolePermissionsMap;
  specs: Record<string, SpecRecord[]>; // keyed by logical SPEC_SHEET_NAME
}

export type AlertSourceType = 'DOCUMENT_EXPIRY' | 'APAR_SERVICE' | 'LAB_CALIBRATION';

export type AlertSeverity = 'OVERDUE' | 'URGENT_30' | 'UPCOMING_60';

export interface ComplianceAlert {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  categoryName: string;
  locationName: string;
  sourceType: AlertSourceType;
  title: string;
  subtitle: string;
  dueDateStr: string;
  daysRemaining: number;
  severity: AlertSeverity;
}

export interface ConfirmActionConfig {
  title: string;
  description: string;
  affectedSheets: string[];
  details?: string[];
  confirmLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => Promise<void>;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type ActiveNavSection =
  | 'dashboard'
  | 'master_categories'
  | 'master_subcategories'
  | 'master_locations'
  | 'master_departments'
  | 'master_statuses'
  | 'master_conditions'
  | 'master_employees'
  | 'tx_add'
  | 'tx_reduce'
  | 'tx_transfer'
  | 'alerts'
  | 'report_category'
  | 'qr'
  | 'history'
  | 'export_template'
  | 'excel'
  | 'settings_company'
  | 'settings_roles'
  | 'settings_users'
  | 'settings_integration';
