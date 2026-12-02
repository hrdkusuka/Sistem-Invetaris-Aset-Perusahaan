export const AUDIT_FIELDS = ['CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY'] as const;

export const CORE_SHEET_HEADERS: Record<string, string[]> = {
  PETUNJUK: ['NO', 'PETUNJUK'],
  ASSETS: [
    'ASSET_ID', 'ASSET_CODE', 'ASSET_NAME', 'CATEGORY_ID', 'SUBCATEGORY_ID',
    'TRACKING_METHOD', 'QUANTITY', 'UNIT', 'ACQUISITION_DATE', 'ACQUISITION_PRICE',
    'LOCATION_ID', 'DEPARTMENT_ID', 'EMPLOYEE_ID', 'ASSET_CONDITION', 'ASSET_STATUS',
    'NOTES', 'IS_ACTIVE', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_CATEGORIES: [
    'CATEGORY_ID', 'CATEGORY_CODE', 'CATEGORY_NAME', 'SPEC_SHEET_NAME', 'DESCRIPTION',
    'IS_ACTIVE', 'SORT_ORDER', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_SUBCATEGORIES: [
    'SUBCATEGORY_ID', 'CATEGORY_ID', 'SUBCATEGORY_CODE', 'SUBCATEGORY_NAME',
    'IS_ACTIVE', 'SORT_ORDER',
  ],
  ASSET_LOCATIONS: [
    'LOCATION_ID', 'LOCATION_CODE', 'LOCATION_NAME', 'LOCATION_TYPE', 'PARENT_LOCATION_ID',
    'ADDRESS', 'PROVINCE', 'CITY_REGENCY', 'DISTRICT', 'VILLAGE', 'BUILDING', 'FLOOR',
    'ROOM_AREA', 'NOTES', 'IS_ACTIVE', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  DEPARTMENTS: [
    'DEPARTMENT_ID', 'DEPARTMENT_CODE', 'DEPARTMENT_NAME', 'PARENT_DEPARTMENT_ID',
    'DESCRIPTION', 'IS_ACTIVE', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  EMPLOYEES: [
    'EMPLOYEE_ID', 'EMPLOYEE_CODE', 'EMPLOYEE_NAME', 'DEPARTMENT_ID', 'POSITION',
    'EMPLOYMENT_STATUS', 'IS_ACTIVE', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  USERS: [
    'USER_ID', 'USERNAME', 'EMPLOYEE_ID', 'USER_STATUS', 'IS_ACTIVE',
    'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_RELATIONS: [
    'RELATION_ID', 'PARENT_ASSET_ID', 'CHILD_ASSET_ID', 'RELATION_TYPE', 'QUANTITY',
    'EFFECTIVE_DATE', 'END_DATE', 'RELATION_STATUS', 'NOTES',
    'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_DOCUMENTS: [
    'DOCUMENT_ID', 'ASSET_ID', 'DOCUMENT_TYPE', 'DOCUMENT_NAME', 'DOCUMENT_NUMBER',
    'ISSUER', 'ISSUE_DATE', 'EXPIRY_DATE', 'VERIFICATION_STATUS', 'DOCUMENT_FILE_URL',
    'NOTES', 'IS_ACTIVE', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_PHOTOS: [
    'PHOTO_ID', 'ASSET_ID', 'PHOTO_TYPE', 'PHOTO_FILE_URL', 'PHOTO_DESCRIPTION',
    'UPLOAD_DATE', 'UPLOADED_BY', 'IS_PRIMARY', 'IS_ACTIVE', 'NOTES',
  ],
  ASSET_HISTORY: [
    'HISTORY_ID', 'ASSET_ID', 'ACTION_TYPE', 'FIELD_NAME', 'OLD_VALUE', 'NEW_VALUE',
    'CHANGE_REASON', 'CHANGED_AT', 'CHANGED_BY',
  ],
  ASSET_LOCATION_HISTORY: [
    'LOCATION_HISTORY_ID', 'ASSET_ID', 'FROM_LOCATION_ID', 'TO_LOCATION_ID',
    'EFFECTIVE_DATE', 'END_DATE', 'CHANGE_REASON', 'NOTES', 'CREATED_AT', 'CREATED_BY',
  ],
  ASSET_ASSIGNMENT_HISTORY: [
    'ASSIGNMENT_HISTORY_ID', 'ASSET_ID', 'FROM_EMPLOYEE_ID', 'TO_EMPLOYEE_ID',
    'FROM_DEPARTMENT_ID', 'TO_DEPARTMENT_ID', 'EFFECTIVE_DATE', 'END_DATE',
    'CHANGE_REASON', 'NOTES', 'CREATED_AT', 'CREATED_BY',
  ],
  ASSET_STATUS_HISTORY: [
    'STATUS_HISTORY_ID', 'ASSET_ID', 'OLD_STATUS', 'NEW_STATUS', 'EFFECTIVE_DATE',
    'CHANGE_REASON', 'NOTES', 'CREATED_AT', 'CREATED_BY',
  ],
  FIELD_DICTIONARY: [
    'FIELD_NAME', 'DEFINITION', 'DATA_TYPE_SUGGESTION', 'VALIDATION_OR_RELATION', 'APPLIES_TO',
  ],
};

// All 25 Category Specification Sheets — Exact column order from PDF Pages 80–118
export const SPEC_SHEET_HEADERS: Record<string, string[]> = {
  ASSET_APAR: [
    'ASSET_ID', 'APAR_TYPE', 'EXTINGUISHING_AGENT', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'CAPACITY_VALUE', 'CAPACITY_UNIT', 'FIRE_CLASS_RATING', 'MANUFACTURE_DATE',
    'INSTALLATION_DATE', 'MOUNTING_TYPE', 'LAST_INSPECTION_DATE', 'LAST_SERVICE_DATE',
    'NEXT_SERVICE_DATE', 'APAR_SPECIFICATION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_VEHICLES: [
    'ASSET_ID', 'VEHICLE_CATEGORY', 'VEHICLE_TYPE', 'BRAND', 'MODEL', 'VARIANT',
    'PRODUCTION_YEAR', 'COLOR', 'LICENSE_PLATE', 'ENGINE_NUMBER', 'CHASSIS_NUMBER',
    'TRANSMISSION_TYPE', 'FUEL_TYPE', 'ENGINE_CAPACITY', 'ENGINE_CAPACITY_UNIT',
    'SEATING_CAPACITY', 'BODY_TYPE', 'STNK_EXPIRY_DATE', 'VEHICLE_DESCRIPTION',
    'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_COOLING_UNITS: [
    'ASSET_ID', 'COOLING_CATEGORY', 'COOLING_TYPE', 'BRAND', 'MODEL', 'VARIANT',
    'PRODUCTION_YEAR', 'INDOOR_SERIAL_NUMBER', 'OUTDOOR_SERIAL_NUMBER', 'UNIT_SERIAL_NUMBER',
    'COOLING_CAPACITY_VALUE', 'COOLING_CAPACITY_UNIT', 'REFRIGERANT_TYPE', 'POWER_VALUE',
    'POWER_UNIT', 'VOLTAGE_VALUE', 'VOLTAGE_UNIT', 'PHASE', 'INSTALLATION_DATE',
    'ROOM_AREA_VALUE', 'ROOM_AREA_UNIT', 'COOLING_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_MACHINES: [
    'ASSET_ID', 'MACHINE_CATEGORY', 'MACHINE_TYPE', 'BRAND', 'MODEL', 'VARIANT',
    'SERIAL_NUMBER', 'PRODUCTION_YEAR', 'MANUFACTURER', 'MACHINE_FUNCTION',
    'PRODUCTION_CAPACITY_VALUE', 'PRODUCTION_CAPACITY_UNIT', 'MOTOR_POWER_VALUE',
    'MOTOR_POWER_UNIT', 'POWER_SUPPLY', 'PHASE', 'FREQUENCY', 'FUEL_TYPE',
    'PRODUCTION_LINE', 'INSTALLATION_DATE', 'MACHINE_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_GENERATORS: [
    'ASSET_ID', 'GENERATOR_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'PRODUCTION_YEAR',
    'ENGINE_BRAND', 'ENGINE_MODEL', 'ENGINE_SERIAL_NUMBER', 'ALTERNATOR_BRAND',
    'ALTERNATOR_MODEL', 'ALTERNATOR_SERIAL_NUMBER', 'POWER_CAPACITY_KVA', 'POWER_CAPACITY_KW',
    'VOLTAGE_VALUE', 'VOLTAGE_UNIT', 'PHASE', 'FREQUENCY', 'POWER_FACTOR', 'FUEL_TYPE',
    'FUEL_TANK_CAPACITY_VALUE', 'FUEL_TANK_CAPACITY_UNIT', 'COOLING_SYSTEM', 'STARTING_SYSTEM',
    'CONTROL_PANEL_TYPE', 'INSTALLATION_DATE', 'GENERATOR_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_GOODS_LIFTS: [
    'ASSET_ID', 'LIFT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'PRODUCTION_YEAR',
    'LOAD_CAPACITY_VALUE', 'LOAD_CAPACITY_UNIT', 'LIFT_SPEED_VALUE', 'LIFT_SPEED_UNIT',
    'NUMBER_OF_FLOORS', 'SERVED_FLOORS', 'LIFT_HEIGHT_VALUE', 'LIFT_HEIGHT_UNIT',
    'DRIVE_SYSTEM', 'MOTOR_POWER_VALUE', 'MOTOR_POWER_UNIT', 'POWER_SUPPLY', 'PHASE',
    'CONTROL_SYSTEM', 'DOOR_TYPE', 'CABIN_DIMENSION', 'SHAFT_DIMENSION', 'INSTALLATION_DATE',
    'PERMIT_REFERENCE', 'LIFT_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_PASSENGER_LIFTS: [
    'ASSET_ID', 'LIFT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'PRODUCTION_YEAR',
    'PASSENGER_CAPACITY', 'LOAD_CAPACITY_VALUE', 'LOAD_CAPACITY_UNIT', 'LIFT_SPEED_VALUE',
    'LIFT_SPEED_UNIT', 'NUMBER_OF_FLOORS', 'SERVED_FLOORS', 'LIFT_HEIGHT_VALUE',
    'LIFT_HEIGHT_UNIT', 'DRIVE_SYSTEM', 'MOTOR_POWER_VALUE', 'MOTOR_POWER_UNIT',
    'POWER_SUPPLY', 'PHASE', 'CONTROL_SYSTEM', 'DOOR_TYPE', 'CABIN_DIMENSION',
    'INSTALLATION_DATE', 'PERMIT_REFERENCE', 'LIFT_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_WORKSHOP_TOOLS: [
    'ASSET_ID', 'TOOL_CATEGORY', 'TOOL_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'POWER_SOURCE', 'MOTOR_POWER_VALUE', 'MOTOR_POWER_UNIT',
    'VOLTAGE_VALUE', 'VOLTAGE_UNIT', 'PHASE', 'CAPACITY_VALUE', 'CAPACITY_UNIT',
    'WORKING_DIMENSION', 'SAFETY_FEATURE', 'TOOL_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_UTILITY_EQUIPMENT: [
    'ASSET_ID', 'UTILITY_TYPE', 'EQUIPMENT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'FLOW_RATE_VALUE', 'FLOW_RATE_UNIT', 'HEAD_VALUE', 'HEAD_UNIT',
    'PRESSURE_VALUE', 'PRESSURE_UNIT', 'CAPACITY_VALUE', 'CAPACITY_UNIT',
    'MOTOR_POWER_VALUE', 'MOTOR_POWER_UNIT', 'VOLTAGE_VALUE', 'VOLTAGE_UNIT', 'PHASE',
    'FREQUENCY', 'FUEL_TYPE', 'TANK_CAPACITY_VALUE', 'TANK_CAPACITY_UNIT',
    'INSTALLATION_DATE', 'UTILITY_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_WAREHOUSE_HANDLING_EQUIPMENT: [
    'ASSET_ID', 'HANDLING_TYPE', 'EQUIPMENT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'DRIVE_TYPE', 'FUEL_TYPE', 'LOAD_CAPACITY_VALUE', 'LOAD_CAPACITY_UNIT',
    'LIFT_HEIGHT_VALUE', 'LIFT_HEIGHT_UNIT', 'FORK_LENGTH_VALUE', 'FORK_LENGTH_UNIT',
    'FORK_WIDTH_VALUE', 'FORK_WIDTH_UNIT', 'LOWERED_HEIGHT_VALUE', 'MAX_LIFT_HEIGHT_VALUE',
    'WHEEL_TYPE', 'WHEEL_MATERIAL', 'BATTERY_TYPE', 'BATTERY_CAPACITY_VALUE',
    'BATTERY_CAPACITY_UNIT', 'CHARGER_SPECIFICATION', 'CONVEYOR_LENGTH_VALUE',
    'CONVEYOR_LENGTH_UNIT', 'DOCK_CAPACITY_VALUE', 'DOCK_CAPACITY_UNIT',
    'HANDLING_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_CLEANING_EQUIPMENT: [
    'ASSET_ID', 'CLEANING_TYPE', 'EQUIPMENT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'POWER_SOURCE', 'POWER_VALUE', 'POWER_UNIT', 'VOLTAGE_VALUE',
    'VOLTAGE_UNIT', 'TANK_CAPACITY_VALUE', 'TANK_CAPACITY_UNIT', 'VACUUM_POWER_VALUE',
    'VACUUM_POWER_UNIT', 'CLEANING_WIDTH_VALUE', 'CLEANING_WIDTH_UNIT', 'CLEANING_DESCRIPTION',
    'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_FIRE_PROTECTION_SYSTEMS: [
    'ASSET_ID', 'FIRE_SYSTEM_CATEGORY', 'FIRE_SYSTEM_TYPE', 'COMPONENT_TYPE', 'BRAND',
    'MODEL', 'SERIAL_NUMBER', 'SYSTEM_TYPE', 'CAPACITY_VALUE', 'CAPACITY_UNIT',
    'RATED_PRESSURE_VALUE', 'RATED_PRESSURE_UNIT', 'FLOW_RATE_VALUE', 'FLOW_RATE_UNIT',
    'COVERAGE_AREA_VALUE', 'COVERAGE_AREA_UNIT', 'ZONE_OR_AREA', 'POWER_VALUE', 'POWER_UNIT',
    'INSTALLATION_DATE', 'FIRE_SYSTEM_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_WEIGHING_EQUIPMENT: [
    'ASSET_ID', 'SCALE_CATEGORY', 'SCALE_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'MAX_CAPACITY_VALUE', 'MAX_CAPACITY_UNIT', 'MIN_CAPACITY_VALUE',
    'MIN_CAPACITY_UNIT', 'READABILITY_VALUE', 'READABILITY_UNIT', 'ACCURACY_CLASS',
    'INDICATOR_TYPE', 'LOAD_CELL_TYPE', 'NUMBER_OF_LOAD_CELLS', 'PLATFORM_LENGTH_VALUE',
    'PLATFORM_WIDTH_VALUE', 'PLATFORM_DIMENSION_UNIT', 'POWER_SUPPLY', 'INSTALLATION_DATE',
    'WEIGHING_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_LAB_QC_EQUIPMENT: [
    'ASSET_ID', 'LAB_EQUIPMENT_CATEGORY', 'EQUIPMENT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'MEASUREMENT_PARAMETER', 'MEASUREMENT_RANGE_MIN', 'MEASUREMENT_RANGE_MAX',
    'MEASUREMENT_RANGE_UNIT', 'READABILITY_VALUE', 'READABILITY_UNIT', 'ACCURACY_SPECIFICATION',
    'MEASUREMENT_METHOD', 'CALIBRATION_REQUIRED', 'CALIBRATION_INTERVAL_VALUE',
    'CALIBRATION_INTERVAL_UNIT', 'POWER_SUPPLY', 'INSTALLATION_DATE', 'LAB_EQUIPMENT_DESCRIPTION',
    'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_ELECTRICAL_EQUIPMENT: [
    'ASSET_ID', 'ELECTRICAL_CATEGORY', 'ELECTRICAL_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'POWER_CAPACITY_VALUE', 'POWER_CAPACITY_UNIT', 'VOLTAGE_VALUE',
    'VOLTAGE_UNIT', 'CURRENT_RATING_VALUE', 'CURRENT_RATING_UNIT', 'PHASE', 'FREQUENCY',
    'POWER_FACTOR', 'PROTECTION_RATING', 'SHORT_CIRCUIT_RATING', 'INSTALLATION_DATE',
    'ELECTRICAL_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_AIR_TREATMENT: [
    'ASSET_ID', 'AIR_TREATMENT_TYPE', 'EQUIPMENT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'CAPACITY_VALUE', 'CAPACITY_UNIT', 'COVERAGE_AREA_VALUE',
    'COVERAGE_AREA_UNIT', 'OZONE_OUTPUT_VALUE', 'OZONE_OUTPUT_UNIT', 'HUMIDITY_CONTROL_RANGE',
    'POWER_VALUE', 'POWER_UNIT', 'VOLTAGE_VALUE', 'VOLTAGE_UNIT', 'CONTROL_TYPE',
    'INSTALLATION_DATE', 'AIR_TREATMENT_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_IT_EQUIPMENT: [
    'ASSET_ID', 'IT_CATEGORY', 'IT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'PRODUCTION_YEAR',
    'PROCESSOR', 'RAM_CAPACITY_VALUE', 'RAM_CAPACITY_UNIT', 'STORAGE_TYPE',
    'STORAGE_CAPACITY_VALUE', 'STORAGE_CAPACITY_UNIT', 'GRAPHIC_CARD', 'OPERATING_SYSTEM',
    'SCREEN_SIZE_VALUE', 'SCREEN_SIZE_UNIT', 'MAC_ADDRESS', 'IP_ADDRESS', 'HOSTNAME',
    'NETWORK_TYPE', 'IT_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_IT_COMPONENTS: [
    'ASSET_ID', 'COMPONENT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'SPECIFICATION',
    'CONNECTION_INTERFACE', 'CAPACITY_VALUE', 'CAPACITY_UNIT', 'COMPONENT_DESCRIPTION',
    'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_SECURITY_SYSTEMS: [
    'ASSET_ID', 'SECURITY_TYPE', 'SECURITY_DEVICE_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'CAMERA_TYPE', 'RESOLUTION', 'LENS_TYPE', 'CHANNEL_CAPACITY', 'STORAGE_CAPACITY_VALUE',
    'STORAGE_CAPACITY_UNIT', 'NETWORK_TYPE', 'POWER_SUPPLY', 'INSTALLATION_DATE',
    'SECURITY_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_DIGITAL_CAMERAS: [
    'ASSET_ID', 'CAMERA_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'PRODUCTION_YEAR',
    'SENSOR_TYPE', 'RESOLUTION', 'LENS_MOUNT', 'LENS_TYPE', 'VIDEO_RESOLUTION',
    'MEMORY_CARD_TYPE', 'BATTERY_TYPE', 'CAMERA_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_MOBILE_DEVICES: [
    'ASSET_ID', 'DEVICE_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'IMEI_1', 'IMEI_2',
    'STORAGE_CAPACITY_VALUE', 'STORAGE_CAPACITY_UNIT', 'RAM_CAPACITY_VALUE', 'RAM_CAPACITY_UNIT',
    'OPERATING_SYSTEM', 'SIM_TYPE', 'PHONE_NUMBER', 'DEVICE_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_FURNITURE: [
    'ASSET_ID', 'FURNITURE_CATEGORY', 'FURNITURE_TYPE', 'BRAND', 'MODEL', 'MATERIAL_TYPE',
    'COLOR', 'DIMENSION_LENGTH_VALUE', 'DIMENSION_WIDTH_VALUE', 'DIMENSION_HEIGHT_VALUE',
    'DIMENSION_UNIT', 'SEATING_CAPACITY', 'LOAD_CAPACITY_VALUE', 'LOAD_CAPACITY_UNIT',
    'FURNITURE_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_ELECTRONIC_EQUIPMENT: [
    'ASSET_ID', 'ELECTRONIC_CATEGORY', 'ELECTRONIC_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'PRODUCTION_YEAR', 'POWER_VALUE', 'POWER_UNIT', 'VOLTAGE_VALUE', 'VOLTAGE_UNIT',
    'CONNECTIVITY_TYPE', 'ELECTRONIC_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_OFFICE_EQUIPMENT: [
    'ASSET_ID', 'OFFICE_EQUIPMENT_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER', 'PRODUCTION_YEAR',
    'SHREDDING_TYPE', 'SHEET_CAPACITY', 'BIN_CAPACITY_VALUE', 'BIN_CAPACITY_UNIT',
    'POWER_VALUE', 'POWER_UNIT', 'VOLTAGE_VALUE', 'VOLTAGE_UNIT', 'OFFICE_EQUIPMENT_DESCRIPTION',
    'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
  ASSET_BUILDING_FACILITIES: [
    'ASSET_ID', 'FACILITY_CATEGORY', 'FACILITY_TYPE', 'BRAND', 'MODEL', 'SERIAL_NUMBER',
    'MATERIAL_TYPE', 'DIMENSION_LENGTH_VALUE', 'DIMENSION_WIDTH_VALUE', 'DIMENSION_HEIGHT_VALUE',
    'DIMENSION_UNIT', 'DRIVE_TYPE', 'LOAD_CAPACITY_VALUE', 'LOAD_CAPACITY_UNIT',
    'CONTROL_SYSTEM', 'INSTALLATION_DATE', 'FACILITY_DESCRIPTION', 'CREATED_AT', 'CREATED_BY', 'UPDATED_AT', 'UPDATED_BY',
  ],
};

export const ALL_SHEET_NAMES_ORDERED: string[] = [
  'PETUNJUK',
  'ASSETS',
  'ASSET_CATEGORIES',
  'ASSET_SUBCATEGORIES',
  'ASSET_LOCATIONS',
  'DEPARTMENTS',
  'EMPLOYEES',
  'USERS',
  'ASSET_RELATIONS',
  'ASSET_DOCUMENTS',
  'ASSET_PHOTOS',
  'ASSET_HISTORY',
  'ASSET_LOCATION_HISTORY',
  'ASSET_ASSIGNMENT_HISTORY',
  'ASSET_STATUS_HISTORY',
  ...Object.keys(SPEC_SHEET_HEADERS),
  'FIELD_DICTIONARY',
];

export function getExcelSafeTabName(logicalName: string): string {
  if (logicalName === 'ASSET_WAREHOUSE_HANDLING_EQUIPMENT') {
    return 'ASSET_WH_HANDLING';
  }
  return logicalName.slice(0, 31);
}

export function getLogicalSheetName(tabName: string): string {
  if (tabName === 'ASSET_WH_HANDLING') {
    return 'ASSET_WAREHOUSE_HANDLING_EQUIPMENT';
  }
  return tabName;
}

export const COMPANY_PROFILE_SHEET_NAME = 'COMPANY_PROFILE';

export const COMPANY_PROFILE_HEADERS = [
  'SETTING_KEY',
  'SETTING_VALUE',
  'UPDATED_AT',
  'UPDATED_BY',
];

export const ROLE_PERMISSIONS_SHEET_NAME = 'ROLE_PERMISSIONS';

export const ROLE_PERMISSIONS_HEADERS = [
  'PERMISSION_KEY',
  'ADMIN',
  'STAFF',
  'VIEWER',
  'UPDATED_AT',
  'UPDATED_BY',
];

export const USER_CREDENTIALS_SHEET_NAME = 'USER_CREDENTIALS';

export const USER_CREDENTIALS_HEADERS = [
  'USER_ID',
  'EMAIL',
  'DISPLAY_NAME',
  'PASSWORD_HASH',
  'RESET_STATUS',
  'RESET_REQUESTED_AT',
  'RESET_NOTE',
  'MUST_CHANGE_PASSWORD',
  'UPDATED_AT',
  'UPDATED_BY',
];

export const ASSET_STATUSES_SHEET_NAME = 'ASSET_STATUSES';

export const ASSET_STATUSES_HEADERS = [
  'STATUS_ID',
  'STATUS_CODE',
  'STATUS_NAME',
  'DESCRIPTION',
  'SORT_ORDER',
  'IS_ACTIVE',
  'CREATED_AT',
  'CREATED_BY',
  'UPDATED_AT',
  'UPDATED_BY',
];

export const ASSET_CONDITIONS_SHEET_NAME = 'ASSET_CONDITIONS';

export const ASSET_CONDITIONS_HEADERS = [
  'CONDITION_ID',
  'CONDITION_CODE',
  'CONDITION_NAME',
  'DESCRIPTION',
  'SORT_ORDER',
  'IS_ACTIVE',
  'CREATED_AT',
  'CREATED_BY',
  'UPDATED_AT',
  'UPDATED_BY',
];

export function getHeadersForSheet(logicalName: string): string[] {
  if (logicalName === COMPANY_PROFILE_SHEET_NAME) {
    return COMPANY_PROFILE_HEADERS;
  }
  if (logicalName === ROLE_PERMISSIONS_SHEET_NAME) {
    return ROLE_PERMISSIONS_HEADERS;
  }
  if (logicalName === USER_CREDENTIALS_SHEET_NAME) {
    return USER_CREDENTIALS_HEADERS;
  }
  if (logicalName === ASSET_STATUSES_SHEET_NAME) {
    return ASSET_STATUSES_HEADERS;
  }
  if (logicalName === ASSET_CONDITIONS_SHEET_NAME) {
    return ASSET_CONDITIONS_HEADERS;
  }
  return CORE_SHEET_HEADERS[logicalName] ?? SPEC_SHEET_HEADERS[logicalName] ?? [];
}

export type SpecFieldGroup =
  | 'Identitas & Tipe Unit'
  | 'Kapasitas, Dimensi & Performa'
  | 'Spesifikasi Perangkat & Konektivitas'
  | 'Daya, Kelistrikan & Energi'
  | 'Jadwal, Instalasi & Perawatan'
  | 'Deskripsi & Spesifikasi Tambahan';

export const SPEC_FIELD_GROUP_ORDER: SpecFieldGroup[] = [
  'Identitas & Tipe Unit',
  'Kapasitas, Dimensi & Performa',
  'Spesifikasi Perangkat & Konektivitas',
  'Daya, Kelistrikan & Energi',
  'Jadwal, Instalasi & Perawatan',
  'Deskripsi & Spesifikasi Tambahan',
];

export interface SpecFieldDef {
  key: string;
  label: string;
  group: SpecFieldGroup;
  type: 'text' | 'number' | 'date' | 'textarea' | 'boolean' | 'select';
  options?: string[];
  placeholder?: string;
}

const SPEC_LABEL_ID_MAP: Record<string, { label: string; group?: SpecFieldGroup; placeholder?: string }> = {
  // Identitas & Tipe Unit
  APAR_TYPE: { label: 'Jenis APAR', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Portable / Trolley / Thermatic' },
  EXTINGUISHING_AGENT: { label: 'Media Pemadam', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Dry Chemical Powder / CO2 / Foam' },
  BRAND: { label: 'Merek (Brand)', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Dell, Toyota, Daikin, Yamato' },
  MODEL: { label: 'Model / Tipe', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Latitude 5440 / Avanza 1.5' },
  VARIANT: { label: 'Varian / Seri', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Standard / Pro / G-Type' },
  SERIAL_NUMBER: { label: 'Nomor Seri (Serial Number)', group: 'Identitas & Tipe Unit', placeholder: 'Masukkan nomor seri pabrikan' },
  INDOOR_SERIAL_NUMBER: { label: 'Nomor Seri Unit Indoor', group: 'Identitas & Tipe Unit', placeholder: 'Nomor seri bagian dalam' },
  OUTDOOR_SERIAL_NUMBER: { label: 'Nomor Seri Unit Outdoor', group: 'Identitas & Tipe Unit', placeholder: 'Nomor seri bagian luar' },
  UNIT_SERIAL_NUMBER: { label: 'Nomor Seri Unit Utama', group: 'Identitas & Tipe Unit', placeholder: 'Nomor seri keseluruhan unit' },
  PRODUCTION_YEAR: { label: 'Tahun Pembuatan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: 2024' },
  MANUFACTURER: { label: 'Pabrikan / Produsen', group: 'Identitas & Tipe Unit', placeholder: 'Nama perusahaan pembuat' },
  COLOR: { label: 'Warna', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Putih, Hitam, Silver, Merah' },
  VEHICLE_CATEGORY: { label: 'Kategori Kendaraan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Operasional / Niaga / Roda 2' },
  VEHICLE_TYPE: { label: 'Jenis Kendaraan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: MPV / Box / Pick Up / Motor' },
  LICENSE_PLATE: { label: 'Nomor Polisi (Plat Nomor)', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: B 1234 ABC' },
  ENGINE_NUMBER: { label: 'Nomor Mesin', group: 'Identitas & Tipe Unit', placeholder: 'Sesuai STNK / BPKB' },
  CHASSIS_NUMBER: { label: 'Nomor Rangka', group: 'Identitas & Tipe Unit', placeholder: 'Sesuai STNK / BPKB' },
  BODY_TYPE: { label: 'Tipe Karoseri / Bodi', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Minibus / Box Aluminium / Bak Terbuka' },
  COOLING_CATEGORY: { label: 'Kategori Pendingin', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: AC Ruangan / Chiller / Cold Storage' },
  COOLING_TYPE: { label: 'Jenis Unit Pendingin', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Split Wall / Cassette / Standing Floor' },
  MACHINE_CATEGORY: { label: 'Kategori Mesin', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Mesin Produksi / Pengemasan' },
  MACHINE_TYPE: { label: 'Jenis Mesin', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: CNC / Mixer / Sealer / Press' },
  MACHINE_FUNCTION: { label: 'Fungsi Utama Mesin', group: 'Identitas & Tipe Unit', placeholder: 'Jelaskan fungsi operasional mesin' },
  PRODUCTION_LINE: { label: 'Lini Produksi', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Line A / Packing Line 2' },
  GENERATOR_TYPE: { label: 'Jenis Genset / Generator', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Silent Type / Open Type' },
  ENGINE_BRAND: { label: 'Merek Mesin (Engine)', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Perkins / Cummins / Yanmar' },
  ENGINE_MODEL: { label: 'Model Mesin (Engine)', group: 'Identitas & Tipe Unit', placeholder: 'Tipe mesin penggerak' },
  ENGINE_SERIAL_NUMBER: { label: 'Nomor Seri Mesin (Engine)', group: 'Identitas & Tipe Unit', placeholder: 'Serial number engine' },
  ALTERNATOR_BRAND: { label: 'Merek Alternator', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Stamford / Leroy Somer' },
  ALTERNATOR_MODEL: { label: 'Model Alternator', group: 'Identitas & Tipe Unit', placeholder: 'Tipe alternator' },
  ALTERNATOR_SERIAL_NUMBER: { label: 'Nomor Seri Alternator', group: 'Identitas & Tipe Unit', placeholder: 'Serial number alternator' },
  LIFT_TYPE: { label: 'Jenis Lift', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Traction / Hydraulic / Dumbwaiter' },
  TOOL_CATEGORY: { label: 'Kategori Peralatan Bengkel', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Power Tool / Hand Tool / Welding' },
  TOOL_TYPE: { label: 'Jenis Peralatan Bengkel', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Mesin Bor / Gerinda / Las Listrik' },
  UTILITY_TYPE: { label: 'Jenis Utilitas', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Pompa Air / Kompresor / Boiler' },
  EQUIPMENT_TYPE: { label: 'Jenis Peralatan', group: 'Identitas & Tipe Unit', placeholder: 'Spesifikasi jenis alat' },
  HANDLING_TYPE: { label: 'Jenis Alat Angkut Gudang', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Forklift / Hand Pallet / Reach Truck' },
  CLEANING_TYPE: { label: 'Jenis Alat Kebersihan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Vacuum / Scrubber / High Pressure' },
  FIRE_SYSTEM_CATEGORY: { label: 'Kategori Sistem Kebakaran', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Hydrant / Sprinkler / Fire Alarm' },
  FIRE_SYSTEM_TYPE: { label: 'Jenis Sistem Kebakaran', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Pompa Jockey / Panel MCFA' },
  COMPONENT_TYPE: { label: 'Jenis Komponen', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: SSD / RAM / Detector / Valve' },
  SYSTEM_TYPE: { label: 'Tipe Sistem', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Konvensional / Addressable' },
  SCALE_CATEGORY: { label: 'Kategori Timbangan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Digital / Analitik / Jembatan Timbang' },
  SCALE_TYPE: { label: 'Jenis Timbangan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Bench Scale / Floor Scale' },
  LAB_EQUIPMENT_CATEGORY: { label: 'Kategori Alat Lab / QC', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Alat Ukur / Instrumen Kimia / Optik' },
  ELECTRICAL_CATEGORY: { label: 'Kategori Peralatan Listrik', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Panel Distribusi / Trafo / UPS' },
  ELECTRICAL_TYPE: { label: 'Jenis Peralatan Listrik', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: LVMDP / Capacitor Bank / Stabilizer' },
  AIR_TREATMENT_TYPE: { label: 'Jenis Pengolah Udara', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Air Purifier / Dehumidifier / Ozone' },
  IT_CATEGORY: { label: 'Kategori Perangkat IT', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Komputer / Laptop / Server / Jaringan' },
  IT_TYPE: { label: 'Jenis Perangkat IT', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Laptop Bisnis / Switch 24-Port' },
  SECURITY_TYPE: { label: 'Jenis Sistem Keamanan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: CCTV / Access Control / Alarm' },
  SECURITY_DEVICE_TYPE: { label: 'Jenis Perangkat Keamanan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: IP Camera / NVR / Mesin Absensi' },
  CAMERA_TYPE: { label: 'Jenis Kamera', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Dome / Bullet / DSLR / Mirrorless' },
  DEVICE_TYPE: { label: 'Jenis Perangkat Mobile', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Smartphone / Tablet / Handheld Scanner' },
  IMEI_1: { label: 'Nomor IMEI 1', group: 'Identitas & Tipe Unit', placeholder: '15 digit IMEI slot 1' },
  IMEI_2: { label: 'Nomor IMEI 2', group: 'Identitas & Tipe Unit', placeholder: '15 digit IMEI slot 2 (jika ada)' },
  FURNITURE_CATEGORY: { label: 'Kategori Furnitur', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Meja / Kursi / Lemari / Rak' },
  FURNITURE_TYPE: { label: 'Jenis Furnitur', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Meja Kerja Staff / Kursi Ergonomis' },
  MATERIAL_TYPE: { label: 'Jenis Material / Bahan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Besi / Kayu / Stainless / Aluminium' },
  ELECTRONIC_CATEGORY: { label: 'Kategori Elektronik', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Audio Visual / Display / Pantry' },
  ELECTRONIC_TYPE: { label: 'Jenis Elektronik', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Smart TV / Proyektor / Dispenser' },
  OFFICE_EQUIPMENT_TYPE: { label: 'Jenis Peralatan Kantor', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Mesin Fotokopi / Paper Shredder / Laminator' },
  FACILITY_CATEGORY: { label: 'Kategori Fasilitas Gedung', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Akses Pintu / Gerbang / Signage' },
  FACILITY_TYPE: { label: 'Jenis Fasilitas Gedung', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Rolling Door / Barrier Gate / Tangga' },
  ZONE_OR_AREA: { label: 'Zona / Area Cakupan', group: 'Identitas & Tipe Unit', placeholder: 'Contoh: Zona 1 Gudang Utama / Lantai 2' },
  PERMIT_REFERENCE: { label: 'Nomor Izin / SIA / Referensi', group: 'Identitas & Tipe Unit', placeholder: 'Nomor sertifikat izin operasional (Disnaker/dll)' },

  // Kapasitas, Dimensi & Performa
  CAPACITY_VALUE: { label: 'Nilai Kapasitas', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 6 / 100 / 500' },
  CAPACITY_UNIT: { label: 'Satuan Kapasitas', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Kg / Liter / Ton / Unit' },
  FIRE_CLASS_RATING: { label: 'Kelas Kebakaran (Rating)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: ABC / BC / K' },
  MOUNTING_TYPE: { label: 'Tipe Pemasangan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Wall Bracket / Box APAR / Trolley' },
  TRANSMISSION_TYPE: { label: 'Jenis Transmisi', group: 'Kapasitas, Dimensi & Performa' },
  ENGINE_CAPACITY: { label: 'Kapasitas Mesin', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 1500 / 2400' },
  ENGINE_CAPACITY_UNIT: { label: 'Satuan Kapasitas Mesin', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: CC / Liter' },
  SEATING_CAPACITY: { label: 'Kapasitas Tempat Duduk', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Jumlah kursi / orang' },
  COOLING_CAPACITY_VALUE: { label: 'Nilai Kapasitas Pendinginan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 2 / 18000' },
  COOLING_CAPACITY_UNIT: { label: 'Satuan Kapasitas Pendinginan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: PK / BTU/h / TR' },
  REFRIGERANT_TYPE: { label: 'Jenis Refrigeran / Freon', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: R32 / R410A / R134a' },
  ROOM_AREA_VALUE: { label: 'Luas Ruangan Terlayani', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 36' },
  ROOM_AREA_UNIT: { label: 'Satuan Luas Ruangan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: m2' },
  PRODUCTION_CAPACITY_VALUE: { label: 'Nilai Kapasitas Produksi', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 500' },
  PRODUCTION_CAPACITY_UNIT: { label: 'Satuan Kapasitas Produksi', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Pcs/Jam, Kg/Jam' },
  LOAD_CAPACITY_VALUE: { label: 'Nilai Kapasitas Beban', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 2000 / 2.5' },
  LOAD_CAPACITY_UNIT: { label: 'Satuan Kapasitas Beban', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Kg / Ton' },
  PASSENGER_CAPACITY: { label: 'Kapasitas Penumpang (Orang)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 8 / 12' },
  LIFT_SPEED_VALUE: { label: 'Kecepatan Angkat Lift', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 1.0' },
  LIFT_SPEED_UNIT: { label: 'Satuan Kecepatan Lift', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: m/s / m/min' },
  NUMBER_OF_FLOORS: { label: 'Jumlah Lantai Dilayani', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 4' },
  SERVED_FLOORS: { label: 'Daftar Lantai Dilayani', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: B1, GF, L2, L3' },
  LIFT_HEIGHT_VALUE: { label: 'Tinggi Angkat', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 3 / 12' },
  LIFT_HEIGHT_UNIT: { label: 'Satuan Tinggi Angkat', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Meter / mm' },
  DRIVE_SYSTEM: { label: 'Sistem Penggerak', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Gearless Traction / Hydraulic' },
  DRIVE_TYPE: { label: 'Tipe Penggerak', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Manual / Elektrik / Diesel' },
  CONTROL_SYSTEM: { label: 'Sistem Kontrol', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: PLC / Microprocessor / Manual' },
  CONTROL_TYPE: { label: 'Tipe Kontrol', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Digital / Analog / Remote' },
  CONTROL_PANEL_TYPE: { label: 'Tipe Panel Kontrol', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: DeepSea / AMF-ATS' },
  DOOR_TYPE: { label: 'Tipe Pintu', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Center Opening / Sliding' },
  CABIN_DIMENSION: { label: 'Dimensi Kabin (P x L x T)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 1600 x 1400 x 2300 mm' },
  SHAFT_DIMENSION: { label: 'Dimensi Shaft / Lubang Lift', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 2000 x 1800 mm' },
  WORKING_DIMENSION: { label: 'Dimensi Area Kerja', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Ukuran kerja alat' },
  SAFETY_FEATURE: { label: 'Fitur Keselamatan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Emergency Stop / Guard Cover' },
  FLOW_RATE_VALUE: { label: 'Nilai Laju Aliran (Flow Rate)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 250' },
  FLOW_RATE_UNIT: { label: 'Satuan Laju Aliran', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: L/min / m3/h / GPM' },
  HEAD_VALUE: { label: 'Nilai Head / Daya Dorong', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 40' },
  HEAD_UNIT: { label: 'Satuan Head', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Meter' },
  PRESSURE_VALUE: { label: 'Nilai Tekanan Kerja', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 8' },
  PRESSURE_UNIT: { label: 'Satuan Tekanan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Bar / PSI / MPa' },
  RATED_PRESSURE_VALUE: { label: 'Nilai Tekanan Nominal', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 10' },
  RATED_PRESSURE_UNIT: { label: 'Satuan Tekanan Nominal', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Bar / PSI' },
  TANK_CAPACITY_VALUE: { label: 'Nilai Kapasitas Tangki', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 500' },
  TANK_CAPACITY_UNIT: { label: 'Satuan Kapasitas Tangki', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Liter / m3' },
  FUEL_TANK_CAPACITY_VALUE: { label: 'Nilai Kapasitas Tangki BBM', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 300' },
  FUEL_TANK_CAPACITY_UNIT: { label: 'Satuan Kapasitas Tangki BBM', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Liter' },
  FORK_LENGTH_VALUE: { label: 'Panjang Garpu (Fork)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 1150' },
  FORK_LENGTH_UNIT: { label: 'Satuan Panjang Garpu', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: mm / cm' },
  FORK_WIDTH_VALUE: { label: 'Lebar Garpu (Fork)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 685' },
  FORK_WIDTH_UNIT: { label: 'Satuan Lebar Garpu', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: mm / cm' },
  LOWERED_HEIGHT_VALUE: { label: 'Tinggi Minimum Garpu', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 85' },
  MAX_LIFT_HEIGHT_VALUE: { label: 'Tinggi Angkat Maksimum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 3000' },
  WHEEL_TYPE: { label: 'Tipe Roda', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Pneumatic / Solid / Tandem' },
  WHEEL_MATERIAL: { label: 'Material Roda', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Polyurethane (PU) / Nylon / Karet' },
  CONVEYOR_LENGTH_VALUE: { label: 'Panjang Konveyor', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 10' },
  CONVEYOR_LENGTH_UNIT: { label: 'Satuan Panjang Konveyor', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Meter' },
  DOCK_CAPACITY_VALUE: { label: 'Kapasitas Dock Leveler', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 10' },
  DOCK_CAPACITY_UNIT: { label: 'Satuan Kapasitas Dock', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Ton' },
  VACUUM_POWER_VALUE: { label: 'Nilai Daya Hisap Vakum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 250' },
  VACUUM_POWER_UNIT: { label: 'Satuan Daya Hisap Vakum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: mbar / kPa' },
  CLEANING_WIDTH_VALUE: { label: 'Lebar Area Pembersihan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 500' },
  CLEANING_WIDTH_UNIT: { label: 'Satuan Lebar Pembersihan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: mm / cm' },
  COVERAGE_AREA_VALUE: { label: 'Luas Area Cakupan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 120' },
  COVERAGE_AREA_UNIT: { label: 'Satuan Area Cakupan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: m2' },
  OZONE_OUTPUT_VALUE: { label: 'Nilai Output Ozon', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 10' },
  OZONE_OUTPUT_UNIT: { label: 'Satuan Output Ozon', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: g/h / mg/h' },
  HUMIDITY_CONTROL_RANGE: { label: 'Rentang Kontrol Kelembapan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 30% - 80% RH' },
  MAX_CAPACITY_VALUE: { label: 'Kapasitas Maksimum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 150' },
  MAX_CAPACITY_UNIT: { label: 'Satuan Kapasitas Maksimum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Kg / gram / Ton' },
  MIN_CAPACITY_VALUE: { label: 'Kapasitas Minimum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 0.5' },
  MIN_CAPACITY_UNIT: { label: 'Satuan Kapasitas Minimum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Kg / gram' },
  READABILITY_VALUE: { label: 'Nilai Ketelitian (Readability)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 0.01 / 0.1' },
  READABILITY_UNIT: { label: 'Satuan Ketelitian', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: gram / mg / Kg' },
  ACCURACY_CLASS: { label: 'Kelas Akurasi', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Class III / OIML' },
  ACCURACY_SPECIFICATION: { label: 'Spesifikasi Akurasi', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: ±0.1% / ±0.05°C' },
  INDICATOR_TYPE: { label: 'Tipe Indikator', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: LED Digital / LCD' },
  LOAD_CELL_TYPE: { label: 'Tipe Load Cell', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Shear Beam / Single Point' },
  NUMBER_OF_LOAD_CELLS: { label: 'Jumlah Load Cell', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 4' },
  PLATFORM_LENGTH_VALUE: { label: 'Panjang Platform Timbangan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 120' },
  PLATFORM_WIDTH_VALUE: { label: 'Lebar Platform Timbangan', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 120' },
  PLATFORM_DIMENSION_UNIT: { label: 'Satuan Dimensi Platform', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: cm / mm' },
  MEASUREMENT_PARAMETER: { label: 'Parameter Pengukuran', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: pH / Suhu / Viskositas / Kadar Air' },
  MEASUREMENT_RANGE_MIN: { label: 'Batas Ukur Minimum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Nilai terendah' },
  MEASUREMENT_RANGE_MAX: { label: 'Batas Ukur Maksimum', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Nilai tertinggi' },
  MEASUREMENT_RANGE_UNIT: { label: 'Satuan Rentang Ukur', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: °C / pH / ppm / %' },
  MEASUREMENT_METHOD: { label: 'Metode Pengukuran', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Digital Sensor / Titrasi / Optik' },
  DIMENSION_LENGTH_VALUE: { label: 'Panjang (Dimensi)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 120' },
  DIMENSION_WIDTH_VALUE: { label: 'Lebar (Dimensi)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 60' },
  DIMENSION_HEIGHT_VALUE: { label: 'Tinggi (Dimensi)', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 75' },
  DIMENSION_UNIT: { label: 'Satuan Dimensi', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: cm / mm / meter' },
  SHREDDING_TYPE: { label: 'Tipe Potongan Penghancur', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Cross Cut / Micro Cut / Strip Cut' },
  SHEET_CAPACITY: { label: 'Kapasitas Lembar Kertas', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 15 lembar' },
  BIN_CAPACITY_VALUE: { label: 'Nilai Kapasitas Wadah', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: 25' },
  BIN_CAPACITY_UNIT: { label: 'Satuan Kapasitas Wadah', group: 'Kapasitas, Dimensi & Performa', placeholder: 'Contoh: Liter' },

  // Spesifikasi Perangkat & Konektivitas
  PROCESSOR: { label: 'Prosesor (CPU)', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: Intel Core i5-1335U / AMD Ryzen 5' },
  RAM_CAPACITY_VALUE: { label: 'Kapasitas RAM', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 16' },
  RAM_CAPACITY_UNIT: { label: 'Satuan RAM', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: GB' },
  STORAGE_TYPE: { label: 'Tipe Penyimpanan', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: NVMe SSD / SATA SSD / HDD' },
  STORAGE_CAPACITY_VALUE: { label: 'Kapasitas Penyimpanan', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 512 / 1' },
  STORAGE_CAPACITY_UNIT: { label: 'Satuan Penyimpanan', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: GB / TB' },
  GRAPHIC_CARD: { label: 'Kartu Grafis (GPU)', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: Intel Iris Xe / RTX 4060' },
  OPERATING_SYSTEM: { label: 'Sistem Operasi (OS)', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: Windows 11 Pro / Android 14 / macOS' },
  SCREEN_SIZE_VALUE: { label: 'Ukuran Layar', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 14 / 24' },
  SCREEN_SIZE_UNIT: { label: 'Satuan Ukuran Layar', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: Inch' },
  MAC_ADDRESS: { label: 'Alamat MAC (MAC Address)', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 00:1A:2B:3C:4D:5E' },
  IP_ADDRESS: { label: 'Alamat IP (IP Address)', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 192.168.1.50' },
  HOSTNAME: { label: 'Nama Host / Perangkat', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: LT-FIN-01' },
  NETWORK_TYPE: { label: 'Tipe Jaringan', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: LAN / Wi-Fi 6 / PoE / 4G' },
  CONNECTION_INTERFACE: { label: 'Antarmuka Koneksi', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: USB-C / PCIe / HDMI / RJ45' },
  CONNECTIVITY_TYPE: { label: 'Jenis Konektivitas', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: HDMI, Bluetooth, Wi-Fi' },
  RESOLUTION: { label: 'Resolusi', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 4 MP / 24.2 MP / 1920x1080' },
  VIDEO_RESOLUTION: { label: 'Resolusi Video', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 4K 60fps / Full HD 1080p' },
  SENSOR_TYPE: { label: 'Tipe Sensor', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: APS-C CMOS / Full Frame' },
  LENS_MOUNT: { label: 'Tipe Mounting Lensa', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: E-Mount / RF-Mount' },
  LENS_TYPE: { label: 'Jenis Lensa', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 2.8mm Fixed / 18-55mm Kit' },
  CHANNEL_CAPACITY: { label: 'Kapasitas Channel', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 16 / 32 Channel' },
  MEMORY_CARD_TYPE: { label: 'Tipe Kartu Memori', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: SDXC UHS-II / MicroSD' },
  SIM_TYPE: { label: 'Tipe Kartu SIM', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: Dual Nano SIM / eSIM' },
  PHONE_NUMBER: { label: 'Nomor Telepon Terpasang', group: 'Spesifikasi Perangkat & Konektivitas', placeholder: 'Contoh: 0812-xxxx-xxxx' },

  // Daya, Kelistrikan & Energi
  POWER_SOURCE: { label: 'Sumber Tenaga', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Listrik / Baterai / Pneumatik' },
  POWER_SUPPLY: { label: 'Catu Daya (Power Supply)', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 220V AC / 380V 3-Phase / PoE' },
  POWER_VALUE: { label: 'Nilai Daya Listrik', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 1500' },
  POWER_UNIT: { label: 'Satuan Daya Listrik', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Watt / kW' },
  MOTOR_POWER_VALUE: { label: 'Nilai Daya Motor', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 5.5' },
  MOTOR_POWER_UNIT: { label: 'Satuan Daya Motor', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: kW / HP' },
  POWER_CAPACITY_KVA: { label: 'Kapasitas Daya (kVA)', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 250' },
  POWER_CAPACITY_KW: { label: 'Kapasitas Daya (kW)', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 200' },
  POWER_CAPACITY_VALUE: { label: 'Nilai Kapasitas Daya', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 100' },
  POWER_CAPACITY_UNIT: { label: 'Satuan Kapasitas Daya', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: kVA / kW / VA' },
  VOLTAGE_VALUE: { label: 'Nilai Tegangan', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 220 / 380' },
  VOLTAGE_UNIT: { label: 'Satuan Tegangan', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Volt / kV' },
  CURRENT_RATING_VALUE: { label: 'Nilai Arus Nominal', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 100' },
  CURRENT_RATING_UNIT: { label: 'Satuan Arus', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Ampere (A)' },
  PHASE: { label: 'Fasa Listrik (Phase)', group: 'Daya, Kelistrikan & Energi' },
  FREQUENCY: { label: 'Frekuensi (Hz)', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 50 Hz' },
  POWER_FACTOR: { label: 'Faktor Daya (Cos φ)', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 0.8' },
  PROTECTION_RATING: { label: 'Rating Proteksi (IP / IK)', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: IP55 / IP65' },
  SHORT_CIRCUIT_RATING: { label: 'Rating Hubung Singkat (kA)', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 36 kA' },
  FUEL_TYPE: { label: 'Jenis Bahan Bakar', group: 'Daya, Kelistrikan & Energi' },
  COOLING_SYSTEM: { label: 'Sistem Pendinginan Mesin', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Radiator / Air Cooled' },
  STARTING_SYSTEM: { label: 'Sistem Starter', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Electric 24V DC / Recoil' },
  BATTERY_TYPE: { label: 'Tipe Baterai', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Lithium-Ion / Lead Acid 48V' },
  BATTERY_CAPACITY_VALUE: { label: 'Nilai Kapasitas Baterai', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 400 / 5000' },
  BATTERY_CAPACITY_UNIT: { label: 'Satuan Kapasitas Baterai', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: Ah / mAh / kWh' },
  CHARGER_SPECIFICATION: { label: 'Spesifikasi Charger', group: 'Daya, Kelistrikan & Energi', placeholder: 'Contoh: 48V 60A Smart Charger' },

  // Jadwal, Instalasi & Perawatan
  MANUFACTURE_DATE: { label: 'Tanggal Produksi / Pembuatan', group: 'Jadwal, Instalasi & Perawatan' },
  INSTALLATION_DATE: { label: 'Tanggal Instalasi / Pemasangan', group: 'Jadwal, Instalasi & Perawatan' },
  LAST_INSPECTION_DATE: { label: 'Tanggal Inspeksi Terakhir', group: 'Jadwal, Instalasi & Perawatan' },
  LAST_SERVICE_DATE: { label: 'Tanggal Servis / Isi Ulang Terakhir', group: 'Jadwal, Instalasi & Perawatan' },
  NEXT_SERVICE_DATE: { label: 'Tanggal Servis / Isi Ulang Berikutnya', group: 'Jadwal, Instalasi & Perawatan' },
  STNK_EXPIRY_DATE: { label: 'Tanggal Jatuh Tempo STNK', group: 'Jadwal, Instalasi & Perawatan' },
  CALIBRATION_REQUIRED: { label: 'Wajib Kalibrasi Berkala?', group: 'Jadwal, Instalasi & Perawatan' },
  CALIBRATION_INTERVAL_VALUE: { label: 'Interval Kalibrasi (Angka)', group: 'Jadwal, Instalasi & Perawatan', placeholder: 'Contoh: 12' },
  CALIBRATION_INTERVAL_UNIT: { label: 'Satuan Interval Kalibrasi', group: 'Jadwal, Instalasi & Perawatan' },

  // Deskripsi & Spesifikasi Tambahan
  SPECIFICATION: { label: 'Rincian Spesifikasi Teknis', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Tuliskan rincian spesifikasi teknis tambahan...' },
  APAR_SPECIFICATION: { label: 'Spesifikasi Lengkap APAR', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan tekanan tabung, kelengkapan selang/nozzle, dll.' },
  VEHICLE_DESCRIPTION: { label: 'Deskripsi & Catatan Kendaraan', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kelengkapan, kondisi ban, aksesoris, dll.' },
  COOLING_DESCRIPTION: { label: 'Deskripsi Unit Pendingin', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan lokasi kompresor, pipa, atau kelengkapan tambahan...' },
  MACHINE_DESCRIPTION: { label: 'Deskripsi Teknis Mesin', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan komponen utama, aksesoris, atau ketentuan operasional...' },
  GENERATOR_DESCRIPTION: { label: 'Deskripsi Teknis Genset', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kanopi, panel ATS, knalpot, atau kelengkapan lain...' },
  LIFT_DESCRIPTION: { label: 'Deskripsi Teknis Lift', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan fitur darurat, ARD, intercom, atau vendor pemeliharaan...' },
  TOOL_DESCRIPTION: { label: 'Deskripsi Peralatan Bengkel', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kelengkapan mata bor, koper, aksesoris...' },
  UTILITY_DESCRIPTION: { label: 'Deskripsi Peralatan Utilitas', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan spesifikasi pendukung atau jalur instalasi...' },
  HANDLING_DESCRIPTION: { label: 'Deskripsi Alat Angkut Gudang', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kondisi garpu, mast, rem, atau aksesoris...' },
  CLEANING_DESCRIPTION: { label: 'Deskripsi Alat Kebersihan', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kelengkapan sikat, selang, atau filter...' },
  FIRE_SYSTEM_DESCRIPTION: { label: 'Deskripsi Sistem Proteksi Kebakaran', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan titik sprinkler, hydrant pillar, atau panel kontrol...' },
  WEIGHING_DESCRIPTION: { label: 'Deskripsi Peralatan Timbangan', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan status tera metrologi, printer label, atau aksesoris...' },
  LAB_EQUIPMENT_DESCRIPTION: { label: 'Deskripsi Alat Laboratorium / QC', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan standar acuan, probe/sensor tambahan, dll.' },
  ELECTRICAL_DESCRIPTION: { label: 'Deskripsi Peralatan Listrik', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan jalur distribusi, MCB/MCCB, atau grounding...' },
  AIR_TREATMENT_DESCRIPTION: { label: 'Deskripsi Pengolah Udara', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan tipe filter HEPA/karbon dan jadwal penggantian...' },
  IT_DESCRIPTION: { label: 'Deskripsi Perangkat IT', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan lisensi software, charger, tas, atau konfigurasi...' },
  COMPONENT_DESCRIPTION: { label: 'Deskripsi Komponen IT', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kompatibilitas atau perangkat induk...' },
  SECURITY_DESCRIPTION: { label: 'Deskripsi Sistem Keamanan', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan titik pantau, penyimpanan rekaman, dll.' },
  CAMERA_DESCRIPTION: { label: 'Deskripsi Kamera & Kelengkapan', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan lensa tambahan, tas, tripod, baterai cadangan...' },
  DEVICE_DESCRIPTION: { label: 'Deskripsi Perangkat Mobile', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kelengkapan charger, case, atau akun perusahaan...' },
  FURNITURE_DESCRIPTION: { label: 'Deskripsi Furnitur', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan kondisi finishing, kunci laci, atau kelengkapan...' },
  ELECTRONIC_DESCRIPTION: { label: 'Deskripsi Perangkat Elektronik', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan remote, bracket dinding, atau kabel pendukung...' },
  OFFICE_EQUIPMENT_DESCRIPTION: { label: 'Deskripsi Peralatan Kantor', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan tipe toner/tinta atau kontrak sewa/servis...' },
  FACILITY_DESCRIPTION: { label: 'Deskripsi Fasilitas Gedung', group: 'Deskripsi & Spesifikasi Tambahan', placeholder: 'Catatan detail konstruksi, pengunci, atau pemeliharaan...' },
};

function inferSpecGroup(key: string): SpecFieldGroup {
  if (key.endsWith('_DESCRIPTION') || key.endsWith('_SPECIFICATION') || key === 'SPECIFICATION') {
    return 'Deskripsi & Spesifikasi Tambahan';
  }
  if (key.endsWith('_DATE') || key.startsWith('CALIBRATION_')) {
    return 'Jadwal, Instalasi & Perawatan';
  }
  if (
    key.includes('POWER') ||
    key.includes('VOLTAGE') ||
    key.includes('CURRENT') ||
    key.includes('FUEL') ||
    key.includes('BATTERY') ||
    key.includes('CHARGER') ||
    key === 'PHASE' ||
    key === 'FREQUENCY'
  ) {
    return 'Daya, Kelistrikan & Energi';
  }
  if (
    key.includes('RAM') ||
    key.includes('STORAGE') ||
    key.includes('PROCESSOR') ||
    key.includes('NETWORK') ||
    key.includes('IP_') ||
    key.includes('MAC_') ||
    key.includes('RESOLUTION')
  ) {
    return 'Spesifikasi Perangkat & Konektivitas';
  }
  if (
    key.includes('CAPACITY') ||
    key.includes('DIMENSION') ||
    key.includes('VALUE') ||
    key.includes('UNIT') ||
    key.includes('HEIGHT') ||
    key.includes('LENGTH') ||
    key.includes('WIDTH') ||
    key.includes('PRESSURE') ||
    key.includes('FLOW_RATE')
  ) {
    return 'Kapasitas, Dimensi & Performa';
  }
  return 'Identitas & Tipe Unit';
}

/**
 * Generates clean human-readable Indonesian field metadata & logical grouping for any spec column
 */
export function getSpecFieldsForSheet(specSheetName: string): SpecFieldDef[] {
  const headers = SPEC_SHEET_HEADERS[specSheetName] ?? [];
  return headers
    .filter((h) => h !== 'ASSET_ID' && !AUDIT_FIELDS.includes(h as (typeof AUDIT_FIELDS)[number]))
    .map((key): SpecFieldDef => {
      const mapped = SPEC_LABEL_ID_MAP[key];
      const fallbackLabel = key
        .split('_')
        .map((w) => {
          const upperWords = ['ID', 'IT', 'QC', 'APAR', 'KVA', 'KW', 'RAM', 'MAC', 'IP', 'IMEI', 'SIM', 'UPS', 'LVMDP', 'MCC', 'ATS', 'AMF', 'NVR', 'DVR', 'CCTV', 'AC', 'BTU'];
          if (upperWords.includes(w)) return w;
          return w.charAt(0) + w.slice(1).toLowerCase();
        })
        .join(' ');

      const label = mapped?.label ?? fallbackLabel;
      const group = mapped?.group ?? inferSpecGroup(key);

      if (key.endsWith('_DATE')) {
        return { key, label, group, type: 'date', placeholder: 'dd/MM/yyyy' };
      }
      if (key.endsWith('_DESCRIPTION') || key.endsWith('_SPECIFICATION') || key === 'SPECIFICATION') {
        return {
          key,
          label,
          group,
          type: 'textarea',
          placeholder: mapped?.placeholder ?? `Masukkan ${label.toLowerCase()}...`,
        };
      }
      if (key === 'CALIBRATION_REQUIRED') {
        return { key, label, group, type: 'select', options: ['True', 'False'] };
      }
      if (key === 'PHASE') {
        return { key, label, group, type: 'select', options: ['1 Phase', '3 Phase'] };
      }
      if (key === 'CALIBRATION_INTERVAL_UNIT') {
        return { key, label, group, type: 'select', options: ['Hari', 'Bulan', 'Tahun'] };
      }
      if (key === 'TRANSMISSION_TYPE') {
        return { key, label, group, type: 'select', options: ['Manual', 'Otomatis', 'CVT', 'AMT'] };
      }
      if (key === 'FUEL_TYPE') {
        return { key, label, group, type: 'select', options: ['Bensin', 'Solar / Diesel', 'Listrik', 'LPG / Gas', 'Hybrid', 'Manual'] };
      }
      if (
        key.endsWith('_VALUE') ||
        key === 'PRODUCTION_YEAR' ||
        key === 'SEATING_CAPACITY' ||
        key === 'NUMBER_OF_FLOORS' ||
        key === 'PASSENGER_CAPACITY' ||
        key === 'POWER_CAPACITY_KVA' ||
        key === 'POWER_CAPACITY_KW' ||
        key === 'CHANNEL_CAPACITY' ||
        key === 'NUMBER_OF_LOAD_CELLS' ||
        key === 'SHEET_CAPACITY' ||
        key === 'MEASUREMENT_RANGE_MIN' ||
        key === 'MEASUREMENT_RANGE_MAX'
      ) {
        return {
          key,
          label,
          group,
          type: 'number',
          placeholder: mapped?.placeholder ?? '0',
        };
      }
      return {
        key,
        label,
        group,
        type: 'text',
        placeholder: mapped?.placeholder ?? `Isi ${label.toLowerCase()}`,
      };
    });
}

