import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FolderTree,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { SPEC_SHEET_HEADERS } from '../data/sheetSchemas';
import {
  fetchWilayahDistricts,
  fetchWilayahProvinces,
  fetchWilayahRegencies,
  fetchWilayahVillages,
  findMatchingWilayah,
  WilayahItem,
} from '../services/wilayahService';
import {
  AssetConditionRecord,
  AssetStatusRecord,
  CategoryRecord,
  DatabaseState,
  DepartmentRecord,
  EmployeeRecord,
  LocationRecord,
  SubcategoryRecord,
  UserRole,
} from '../types/inventory';
import { generateId, isTruthyString } from '../utils/formatters';

export type MasterTab =
  | 'categories'
  | 'subcategories'
  | 'locations'
  | 'departments'
  | 'statuses'
  | 'conditions'
  | 'employees';

interface MasterDataViewProps {
  db: DatabaseState;
  role: UserRole;
  canManageMaster: boolean;
  activeTab: MasterTab;
  onTabChange: (tab: MasterTab) => void;
  onSaveCategory: (cat: CategoryRecord, isEdit: boolean) => void;
  onDeleteCategory: (cat: CategoryRecord) => void;
  onSaveSubcategory: (sub: SubcategoryRecord, isEdit: boolean) => void;
  onDeleteSubcategory: (sub: SubcategoryRecord) => void;
  onSaveLocation: (loc: LocationRecord, isEdit: boolean) => void;
  onDeleteLocation: (loc: LocationRecord) => void;
  onSaveDepartment: (dept: DepartmentRecord, isEdit: boolean) => void;
  onDeleteDepartment: (dept: DepartmentRecord) => void;
  onSaveAssetStatus: (status: AssetStatusRecord, isEdit: boolean) => void;
  onDeleteAssetStatus: (status: AssetStatusRecord) => void;
  onSaveAssetCondition: (cond: AssetConditionRecord, isEdit: boolean) => void;
  onDeleteAssetCondition: (cond: AssetConditionRecord) => void;
  onSaveEmployee: (emp: EmployeeRecord, isEdit: boolean) => void;
  onDeleteEmployee: (emp: EmployeeRecord) => void;
}

const SPEC_SHEET_OPTIONS = Object.keys(SPEC_SHEET_HEADERS).sort();

const LOCATION_TYPES = [
  'KANTOR',
  'GUDANG',
  'PABRIK',
  'CABANG',
  'GEDUNG',
  'RUANGAN',
  'AREA',
  'PROYEK',
  'LAINNYA',
];

const LOCATION_TYPE_PREFIX: Record<string, string> = {
  KANTOR: 'KTR',
  GUDANG: 'GDG',
  PABRIK: 'PBR',
  CABANG: 'CBG',
  GEDUNG: 'GDN',
  RUANGAN: 'RNG',
  AREA: 'ARA',
  PROYEK: 'PRY',
  LAINNYA: 'LOC',
};

function generateNextLocationCode(
  existingLocations: LocationRecord[],
  locationType: string
): string {
  const seg = LOCATION_TYPE_PREFIX[locationType.trim().toUpperCase()] || 'LOC';
  const prefix = seg === 'LOC' ? 'LOC-' : `LOC-${seg}-`;
  const existingSet = new Set(
    existingLocations.map((l) => (l.LOCATION_CODE || '').trim().toUpperCase())
  );
  let maxSeq = 0;
  for (const loc of existingLocations) {
    const code = (loc.LOCATION_CODE || '').trim().toUpperCase();
    if (code.startsWith(prefix)) {
      const tail = code.slice(prefix.length);
      const parsed = parseInt(tail, 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  let seq = maxSeq + 1;
  let candidate = `${prefix}${String(seq).padStart(3, '0')}`;
  while (existingSet.has(candidate)) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(3, '0')}`;
  }
  return candidate;
}

const EMPLOYMENT_STATUSES = ['TETAP', 'KONTRAK', 'MAGANG', 'OUTSOURCING', 'NONAKTIF'];

const PAGE_SIZE = 25;

type DetailModalState =
  | { type: 'category'; item: CategoryRecord }
  | { type: 'subcategory'; item: SubcategoryRecord }
  | { type: 'location'; item: LocationRecord }
  | { type: 'department'; item: DepartmentRecord }
  | { type: 'status'; item: AssetStatusRecord }
  | { type: 'condition'; item: AssetConditionRecord }
  | { type: 'employee'; item: EmployeeRecord }
  | null;

type FormModalState =
  | { type: 'category'; editing: CategoryRecord | null }
  | { type: 'subcategory'; editing: SubcategoryRecord | null }
  | { type: 'location'; editing: LocationRecord | null }
  | { type: 'department'; editing: DepartmentRecord | null }
  | { type: 'status'; editing: AssetStatusRecord | null }
  | { type: 'condition'; editing: AssetConditionRecord | null }
  | { type: 'employee'; editing: EmployeeRecord | null }
  | null;

const TAB_CONFIG: Array<{
  id: MasterTab;
  label: string;
  sheetName: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'categories',
    label: 'Kategori Aset',
    sheetName: 'ASSET_CATEGORIES',
    description: 'Kelola kategori utama aset dan pemetaan sheet spesifikasi 1:1 di Google Sheets.',
    icon: FolderTree,
  },
  {
    id: 'subcategories',
    label: 'Subkategori Aset',
    sheetName: 'ASSET_SUBCATEGORIES',
    description: 'Kelola klasifikasi turunan untuk setiap kategori aset perusahaan.',
    icon: Layers,
  },
  {
    id: 'locations',
    label: 'Lokasi',
    sheetName: 'ASSET_LOCATIONS',
    description: 'Kelola kantor, gedung, gudang, ruangan, dan lokasi penempatan aset.',
    icon: MapPin,
  },
  {
    id: 'departments',
    label: 'Departemen',
    sheetName: 'DEPARTMENTS',
    description: 'Kelola struktur divisi, unit kerja, dan departemen penanggung jawab aset.',
    icon: Building2,
  },
  {
    id: 'statuses',
    label: 'Status Operasional Aset',
    sheetName: 'ASSET_STATUSES',
    description: 'Kelola daftar status operasional aset (Aktif, Cadangan, Perbaikan, Dipinjam, dll.) yang digunakan pada seluruh transaksi.',
    icon: Activity,
  },
  {
    id: 'conditions',
    label: 'Kondisi Fisik Aset',
    sheetName: 'ASSET_CONDITIONS',
    description: 'Kelola daftar kondisi fisik aset (Baik, Rusak Ringan, Rusak Berat, Tidak Layak, dll.) untuk pencatatan & inspeksi.',
    icon: ShieldCheck,
  },
  {
    id: 'employees',
    label: 'Karyawan / PIC',
    sheetName: 'EMPLOYEES',
    description: 'Kelola daftar karyawan penanggung jawab (PIC) pemegang aset perusahaan.',
    icon: UserCheck,
  },
];

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  db,
  role,
  canManageMaster,
  activeTab,
  onTabChange,
  onSaveCategory,
  onDeleteCategory,
  onSaveSubcategory,
  onDeleteSubcategory,
  onSaveLocation,
  onDeleteLocation,
  onSaveDepartment,
  onDeleteDepartment,
  onSaveAssetStatus,
  onDeleteAssetStatus,
  onSaveAssetCondition,
  onDeleteAssetCondition,
  onSaveEmployee,
  onDeleteEmployee,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [subCategoryParentFilter, setSubCategoryParentFilter] = useState('');
  const [locationTypeFilter, setLocationTypeFilter] = useState('');
  const [employeeDeptFilter, setEmployeeDeptFilter] = useState('');
  const [page, setPage] = useState(1);

  const [detailModal, setDetailModal] = useState<DetailModalState>(null);
  const [formModal, setFormModal] = useState<FormModalState>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Category Form State
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catSpecSheet, setCatSpecSheet] = useState(SPEC_SHEET_OPTIONS[0] || 'ASSET_OFFICE_EQUIPMENT');
  const [catSortOrder, setCatSortOrder] = useState('1');
  const [catDescription, setCatDescription] = useState('');
  const [catIsActive, setCatIsActive] = useState('True');

  // Subcategory Form State
  const [subCategoryId, setSubCategoryId] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subSortOrder, setSubSortOrder] = useState('1');
  const [subIsActive, setSubIsActive] = useState('True');

  // Location Form State
  const [locCode, setLocCode] = useState('');
  const [isLocCodeManual, setIsLocCodeManual] = useState(false);
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState('KANTOR');
  const [locAddress, setLocAddress] = useState('');
  const [locProvince, setLocProvince] = useState('');
  const [locCity, setLocCity] = useState('');
  const [locDistrict, setLocDistrict] = useState('');
  const [locVillage, setLocVillage] = useState('');
  const [locBuilding, setLocBuilding] = useState('');
  const [locFloor, setLocFloor] = useState('');
  const [locRoom, setLocRoom] = useState('');
  const [locNotes, setLocNotes] = useState('');
  const [locIsActive, setLocIsActive] = useState('True');

  // Indonesian Wilayah Cascading Dropdown State
  const [wilayahManualMode, setWilayahManualMode] = useState(false);
  const [wilayahError, setWilayahError] = useState<string | null>(null);
  const [provinces, setProvinces] = useState<WilayahItem[]>([]);
  const [regencies, setRegencies] = useState<WilayahItem[]>([]);
  const [districts, setDistricts] = useState<WilayahItem[]>([]);
  const [villages, setVillages] = useState<WilayahItem[]>([]);
  const [selectedProvinceCode, setSelectedProvinceCode] = useState('');
  const [selectedRegencyCode, setSelectedRegencyCode] = useState('');
  const [selectedDistrictCode, setSelectedDistrictCode] = useState('');
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingRegencies, setLoadingRegencies] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingVillages, setLoadingVillages] = useState(false);

  // Department Form State
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptParentId, setDeptParentId] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptIsActive, setDeptIsActive] = useState('True');

  // Asset Status Form State
  const [stsCode, setStsCode] = useState('');
  const [stsName, setStsName] = useState('');
  const [stsDesc, setStsDesc] = useState('');
  const [stsSortOrder, setStsSortOrder] = useState('1');
  const [stsIsActive, setStsIsActive] = useState('True');

  // Asset Condition Form State
  const [cndCode, setCndCode] = useState('');
  const [cndName, setCndName] = useState('');
  const [cndDesc, setCndDesc] = useState('');
  const [cndSortOrder, setCndSortOrder] = useState('1');
  const [cndIsActive, setCndIsActive] = useState('True');

  // Employee Form State
  const [empCode, setEmpCode] = useState('');
  const [empName, setEmpName] = useState('');
  const [empDeptId, setEmpDeptId] = useState('');
  const [empPosition, setEmpPosition] = useState('');
  const [empStatus, setEmpStatus] = useState('TETAP');
  const [empIsActive, setEmpIsActive] = useState('True');

  // Lookup maps & reference counts
  const categoryMap = useMemo(
    () => new Map(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c])),
    [db.ASSET_CATEGORIES]
  );
  const departmentMap = useMemo(
    () => new Map(db.DEPARTMENTS.map((d) => [d.DEPARTMENT_ID, d])),
    [db.DEPARTMENTS]
  );

  const assetCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of db.ASSETS) {
      map.set(a.CATEGORY_ID, (map.get(a.CATEGORY_ID) ?? 0) + 1);
    }
    return map;
  }, [db.ASSETS]);

  const subCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of db.ASSET_SUBCATEGORIES) {
      map.set(s.CATEGORY_ID, (map.get(s.CATEGORY_ID) ?? 0) + 1);
    }
    return map;
  }, [db.ASSET_SUBCATEGORIES]);

  const assetCountBySubcategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of db.ASSETS) {
      map.set(a.SUBCATEGORY_ID, (map.get(a.SUBCATEGORY_ID) ?? 0) + 1);
    }
    return map;
  }, [db.ASSETS]);

  const assetCountByLocation = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of db.ASSETS) {
      map.set(a.LOCATION_ID, (map.get(a.LOCATION_ID) ?? 0) + 1);
    }
    return map;
  }, [db.ASSETS]);

  const assetCountByDepartment = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of db.ASSETS) {
      map.set(a.DEPARTMENT_ID, (map.get(a.DEPARTMENT_ID) ?? 0) + 1);
    }
    return map;
  }, [db.ASSETS]);

  const employeeCountByDepartment = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of db.EMPLOYEES) {
      map.set(e.DEPARTMENT_ID, (map.get(e.DEPARTMENT_ID) ?? 0) + 1);
    }
    return map;
  }, [db.EMPLOYEES]);

  const assetCountByEmployee = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of db.ASSETS) {
      map.set(a.EMPLOYEE_ID, (map.get(a.EMPLOYEE_ID) ?? 0) + 1);
    }
    return map;
  }, [db.ASSETS]);

  const assetCountByStatus = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of db.ASSETS) {
      const code = (a.ASSET_STATUS || '').trim().toUpperCase();
      if (code) map.set(code, (map.get(code) ?? 0) + 1);
    }
    return map;
  }, [db.ASSETS]);

  const assetCountByCondition = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of db.ASSETS) {
      const code = (a.ASSET_CONDITION || '').trim().toUpperCase();
      if (code) map.set(code, (map.get(code) ?? 0) + 1);
    }
    return map;
  }, [db.ASSETS]);

  const handleTabSwitch = (nextTab: MasterTab) => {
    setSearch('');
    setStatusFilter('ALL');
    setPage(1);
    onTabChange(nextTab);
  };

  // Filtered datasets
  const matchesStatus = (isActiveStr: string) => {
    if (statusFilter === 'ALL') return true;
    const active = isTruthyString(isActiveStr);
    return statusFilter === 'ACTIVE' ? active : !active;
  };

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.ASSET_CATEGORIES]
      .filter((c) => {
        if (!matchesStatus(c.IS_ACTIVE)) return false;
        if (!q) return true;
        return (
          c.CATEGORY_CODE.toLowerCase().includes(q) ||
          c.CATEGORY_NAME.toLowerCase().includes(q) ||
          c.SPEC_SHEET_NAME.toLowerCase().includes(q) ||
          (c.DESCRIPTION || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
  }, [db.ASSET_CATEGORIES, search, statusFilter]);

  const filteredSubcategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.ASSET_SUBCATEGORIES]
      .filter((s) => {
        if (!matchesStatus(s.IS_ACTIVE)) return false;
        if (subCategoryParentFilter && s.CATEGORY_ID !== subCategoryParentFilter) return false;
        if (!q) return true;
        const parentName = categoryMap.get(s.CATEGORY_ID)?.CATEGORY_NAME || '';
        return (
          s.SUBCATEGORY_CODE.toLowerCase().includes(q) ||
          s.SUBCATEGORY_NAME.toLowerCase().includes(q) ||
          parentName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.CATEGORY_ID !== b.CATEGORY_ID) return a.CATEGORY_ID.localeCompare(b.CATEGORY_ID);
        return Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999);
      });
  }, [db.ASSET_SUBCATEGORIES, search, statusFilter, subCategoryParentFilter, categoryMap]);

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.ASSET_LOCATIONS].filter((l) => {
      if (!matchesStatus(l.IS_ACTIVE)) return false;
      if (locationTypeFilter && l.LOCATION_TYPE !== locationTypeFilter) return false;
      if (!q) return true;
      return (
        l.LOCATION_CODE.toLowerCase().includes(q) ||
        l.LOCATION_NAME.toLowerCase().includes(q) ||
        l.LOCATION_TYPE.toLowerCase().includes(q) ||
        (l.CITY_REGENCY || '').toLowerCase().includes(q) ||
        (l.BUILDING || '').toLowerCase().includes(q) ||
        (l.ROOM_AREA || '').toLowerCase().includes(q) ||
        (l.ADDRESS || '').toLowerCase().includes(q)
      );
    });
  }, [db.ASSET_LOCATIONS, search, statusFilter, locationTypeFilter]);

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.DEPARTMENTS].filter((d) => {
      if (!matchesStatus(d.IS_ACTIVE)) return false;
      if (!q) return true;
      const parentName = departmentMap.get(d.PARENT_DEPARTMENT_ID)?.DEPARTMENT_NAME || '';
      return (
        d.DEPARTMENT_CODE.toLowerCase().includes(q) ||
        d.DEPARTMENT_NAME.toLowerCase().includes(q) ||
        (d.DESCRIPTION || '').toLowerCase().includes(q) ||
        parentName.toLowerCase().includes(q)
      );
    });
  }, [db.DEPARTMENTS, search, statusFilter, departmentMap]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.EMPLOYEES].filter((e) => {
      if (!matchesStatus(e.IS_ACTIVE)) return false;
      if (employeeDeptFilter && e.DEPARTMENT_ID !== employeeDeptFilter) return false;
      if (!q) return true;
      const deptName = departmentMap.get(e.DEPARTMENT_ID)?.DEPARTMENT_NAME || '';
      return (
        e.EMPLOYEE_CODE.toLowerCase().includes(q) ||
        e.EMPLOYEE_NAME.toLowerCase().includes(q) ||
        (e.POSITION || '').toLowerCase().includes(q) ||
        deptName.toLowerCase().includes(q)
      );
    });
  }, [db.EMPLOYEES, search, statusFilter, employeeDeptFilter, departmentMap]);

  const filteredStatuses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(db.ASSET_STATUSES ?? [])]
      .filter((s) => {
        if (!matchesStatus(s.IS_ACTIVE)) return false;
        if (!q) return true;
        return (
          s.STATUS_CODE.toLowerCase().includes(q) ||
          s.STATUS_NAME.toLowerCase().includes(q) ||
          (s.DESCRIPTION || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
  }, [db.ASSET_STATUSES, search, statusFilter]);

  const filteredConditions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(db.ASSET_CONDITIONS ?? [])]
      .filter((c) => {
        if (!matchesStatus(c.IS_ACTIVE)) return false;
        if (!q) return true;
        return (
          c.CONDITION_CODE.toLowerCase().includes(q) ||
          c.CONDITION_NAME.toLowerCase().includes(q) ||
          (c.DESCRIPTION || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
  }, [db.ASSET_CONDITIONS, search, statusFilter]);

  // Pagination for current list
  const totalFilteredRows =
    activeTab === 'categories'
      ? filteredCategories.length
      : activeTab === 'subcategories'
        ? filteredSubcategories.length
        : activeTab === 'locations'
          ? filteredLocations.length
          : activeTab === 'departments'
            ? filteredDepartments.length
            : activeTab === 'statuses'
              ? filteredStatuses.length
              : activeTab === 'conditions'
                ? filteredConditions.length
                : filteredEmployees.length;

  const totalPages = Math.max(1, Math.ceil(totalFilteredRows / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;

  const pagedCategories = filteredCategories.slice(startIdx, startIdx + PAGE_SIZE);
  const pagedSubcategories = filteredSubcategories.slice(startIdx, startIdx + PAGE_SIZE);
  const pagedLocations = filteredLocations.slice(startIdx, startIdx + PAGE_SIZE);
  const pagedDepartments = filteredDepartments.slice(startIdx, startIdx + PAGE_SIZE);
  const pagedStatuses = filteredStatuses.slice(startIdx, startIdx + PAGE_SIZE);
  const pagedConditions = filteredConditions.slice(startIdx, startIdx + PAGE_SIZE);
  const pagedEmployees = filteredEmployees.slice(startIdx, startIdx + PAGE_SIZE);

  // Open Create / Edit Modals
  const openCategoryForm = (editing: CategoryRecord | null) => {
    setFormError(null);
    if (editing) {
      setCatCode(editing.CATEGORY_CODE);
      setCatName(editing.CATEGORY_NAME);
      setCatSpecSheet(editing.SPEC_SHEET_NAME || SPEC_SHEET_OPTIONS[0]);
      setCatSortOrder(editing.SORT_ORDER || '1');
      setCatDescription(editing.DESCRIPTION || '');
      setCatIsActive(isTruthyString(editing.IS_ACTIVE) ? 'True' : 'False');
    } else {
      const nextSort = String(db.ASSET_CATEGORIES.length + 1);
      setCatCode('');
      setCatName('');
      setCatSpecSheet('ASSET_OFFICE_EQUIPMENT');
      setCatSortOrder(nextSort);
      setCatDescription('');
      setCatIsActive('True');
    }
    setFormModal({ type: 'category', editing });
  };

  const openSubcategoryForm = (editing: SubcategoryRecord | null) => {
    setFormError(null);
    if (editing) {
      setSubCategoryId(editing.CATEGORY_ID);
      setSubCode(editing.SUBCATEGORY_CODE);
      setSubName(editing.SUBCATEGORY_NAME);
      setSubSortOrder(editing.SORT_ORDER || '1');
      setSubIsActive(isTruthyString(editing.IS_ACTIVE) ? 'True' : 'False');
    } else {
      const defaultParent = subCategoryParentFilter || db.ASSET_CATEGORIES[0]?.CATEGORY_ID || '';
      const siblingCount = db.ASSET_SUBCATEGORIES.filter((s) => s.CATEGORY_ID === defaultParent).length;
      setSubCategoryId(defaultParent);
      setSubCode('');
      setSubName('');
      setSubSortOrder(String(siblingCount + 1));
      setSubIsActive('True');
    }
    setFormModal({ type: 'subcategory', editing });
  };

  // Load provinces and hydrate cascading region codes when Location modal opens
  useEffect(() => {
    if (formModal?.type !== 'location') return;
    let cancelled = false;

    const hydrateWilayah = async () => {
      setWilayahError(null);
      setLoadingProvinces(true);
      try {
        const provList = await fetchWilayahProvinces();
        if (cancelled) return;
        setProvinces(provList);

        const initialProvName = formModal.editing?.PROVINCE || '';
        const initialCityName = formModal.editing?.CITY_REGENCY || '';
        const initialDistName = formModal.editing?.DISTRICT || '';
        const initialVillName = formModal.editing?.VILLAGE || '';

        if (!initialProvName) return;
        const matchedProv = findMatchingWilayah(provList, initialProvName);
        if (!matchedProv) return;
        setSelectedProvinceCode(matchedProv.code);

        setLoadingRegencies(true);
        const regList = await fetchWilayahRegencies(matchedProv.code);
        if (cancelled) return;
        setRegencies(regList);
        setLoadingRegencies(false);

        if (!initialCityName) return;
        const matchedReg = findMatchingWilayah(regList, initialCityName);
        if (!matchedReg) return;
        setSelectedRegencyCode(matchedReg.code);

        setLoadingDistricts(true);
        const distList = await fetchWilayahDistricts(matchedReg.code);
        if (cancelled) return;
        setDistricts(distList);
        setLoadingDistricts(false);

        if (!initialDistName) return;
        const matchedDist = findMatchingWilayah(distList, initialDistName);
        if (!matchedDist) return;
        setSelectedDistrictCode(matchedDist.code);

        setLoadingVillages(true);
        const villList = await fetchWilayahVillages(matchedDist.code);
        if (cancelled) return;
        setVillages(villList);
        setLoadingVillages(false);

        if (initialVillName) {
          const matchedVill = findMatchingWilayah(villList, initialVillName);
          if (matchedVill) {
            setLocVillage(matchedVill.name);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setWilayahError(
            err instanceof Error
              ? err.message
              : 'Data wilayah otomatis tidak dapat dimuat. Anda dapat mengisi manual.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingProvinces(false);
          setLoadingRegencies(false);
          setLoadingDistricts(false);
          setLoadingVillages(false);
        }
      }
    };

    void hydrateWilayah();
    return () => {
      cancelled = true;
    };
  }, [formModal]);

  const handleProvinceSelect = async (provCode: string) => {
    setSelectedProvinceCode(provCode);
    setSelectedRegencyCode('');
    setSelectedDistrictCode('');
    setRegencies([]);
    setDistricts([]);
    setVillages([]);
    setLocCity('');
    setLocDistrict('');
    setLocVillage('');
    setWilayahError(null);

    const matched = provinces.find((p) => p.code === provCode);
    setLocProvince(matched ? matched.name : '');
    if (!provCode) return;

    setLoadingRegencies(true);
    try {
      const list = await fetchWilayahRegencies(provCode);
      setRegencies(list);
    } catch (err) {
      setWilayahError(err instanceof Error ? err.message : 'Gagal memuat Kota/Kabupaten.');
    } finally {
      setLoadingRegencies(false);
    }
  };

  const handleRegencySelect = async (regCode: string) => {
    setSelectedRegencyCode(regCode);
    setSelectedDistrictCode('');
    setDistricts([]);
    setVillages([]);
    setLocDistrict('');
    setLocVillage('');
    setWilayahError(null);

    const matched = regencies.find((r) => r.code === regCode);
    setLocCity(matched ? matched.name : '');
    if (!regCode) return;

    setLoadingDistricts(true);
    try {
      const list = await fetchWilayahDistricts(regCode);
      setDistricts(list);
    } catch (err) {
      setWilayahError(err instanceof Error ? err.message : 'Gagal memuat Kecamatan.');
    } finally {
      setLoadingDistricts(false);
    }
  };

  const handleDistrictSelect = async (distCode: string) => {
    setSelectedDistrictCode(distCode);
    setVillages([]);
    setLocVillage('');
    setWilayahError(null);

    const matched = districts.find((d) => d.code === distCode);
    setLocDistrict(matched ? matched.name : '');
    if (!distCode) return;

    setLoadingVillages(true);
    try {
      const list = await fetchWilayahVillages(distCode);
      setVillages(list);
    } catch (err) {
      setWilayahError(err instanceof Error ? err.message : 'Gagal memuat Kelurahan/Desa.');
    } finally {
      setLoadingVillages(false);
    }
  };

  const openLocationForm = (editing: LocationRecord | null) => {
    setFormError(null);
    setWilayahError(null);
    setWilayahManualMode(false);
    setSelectedProvinceCode('');
    setSelectedRegencyCode('');
    setSelectedDistrictCode('');
    setRegencies([]);
    setDistricts([]);
    setVillages([]);

    if (editing) {
      setLocCode(editing.LOCATION_CODE);
      setIsLocCodeManual(true);
      setLocName(editing.LOCATION_NAME);
      setLocType(editing.LOCATION_TYPE || 'KANTOR');
      setLocAddress(editing.ADDRESS || '');
      setLocProvince(editing.PROVINCE || '');
      setLocCity(editing.CITY_REGENCY || '');
      setLocDistrict(editing.DISTRICT || '');
      setLocVillage(editing.VILLAGE || '');
      setLocBuilding(editing.BUILDING || '');
      setLocFloor(editing.FLOOR || '');
      setLocRoom(editing.ROOM_AREA || '');
      setLocNotes(editing.NOTES || '');
      setLocIsActive(isTruthyString(editing.IS_ACTIVE) ? 'True' : 'False');
    } else {
      const defaultType = 'KANTOR';
      setLocCode(generateNextLocationCode(db.ASSET_LOCATIONS, defaultType));
      setIsLocCodeManual(false);
      setLocName('');
      setLocType(defaultType);
      setLocAddress('');
      setLocProvince('');
      setLocCity('');
      setLocDistrict('');
      setLocVillage('');
      setLocBuilding('');
      setLocFloor('');
      setLocRoom('');
      setLocNotes('');
      setLocIsActive('True');
    }
    setFormModal({ type: 'location', editing });
  };

  const openDepartmentForm = (editing: DepartmentRecord | null) => {
    setFormError(null);
    if (editing) {
      setDeptCode(editing.DEPARTMENT_CODE);
      setDeptName(editing.DEPARTMENT_NAME);
      setDeptParentId(editing.PARENT_DEPARTMENT_ID || '');
      setDeptDesc(editing.DESCRIPTION || '');
      setDeptIsActive(isTruthyString(editing.IS_ACTIVE) ? 'True' : 'False');
    } else {
      setDeptCode('');
      setDeptName('');
      setDeptParentId('');
      setDeptDesc('');
      setDeptIsActive('True');
    }
    setFormModal({ type: 'department', editing });
  };

  const openEmployeeForm = (editing: EmployeeRecord | null) => {
    setFormError(null);
    if (editing) {
      setEmpCode(editing.EMPLOYEE_CODE);
      setEmpName(editing.EMPLOYEE_NAME);
      setEmpDeptId(editing.DEPARTMENT_ID || '');
      setEmpPosition(editing.POSITION || '');
      setEmpStatus(editing.EMPLOYMENT_STATUS || 'TETAP');
      setEmpIsActive(isTruthyString(editing.IS_ACTIVE) ? 'True' : 'False');
    } else {
      setEmpCode('');
      setEmpName('');
      setEmpDeptId(employeeDeptFilter || db.DEPARTMENTS[0]?.DEPARTMENT_ID || '');
      setEmpPosition('');
      setEmpStatus('TETAP');
      setEmpIsActive('True');
    }
    setFormModal({ type: 'employee', editing });
  };

  const openStatusForm = (editing: AssetStatusRecord | null) => {
    setFormError(null);
    if (editing) {
      setStsCode(editing.STATUS_CODE);
      setStsName(editing.STATUS_NAME);
      setStsDesc(editing.DESCRIPTION || '');
      setStsSortOrder(editing.SORT_ORDER || '1');
      setStsIsActive(isTruthyString(editing.IS_ACTIVE) ? 'True' : 'False');
    } else {
      setStsCode('');
      setStsName('');
      setStsDesc('');
      setStsSortOrder(String((db.ASSET_STATUSES ?? []).length + 1));
      setStsIsActive('True');
    }
    setFormModal({ type: 'status', editing });
  };

  const openConditionForm = (editing: AssetConditionRecord | null) => {
    setFormError(null);
    if (editing) {
      setCndCode(editing.CONDITION_CODE);
      setCndName(editing.CONDITION_NAME);
      setCndDesc(editing.DESCRIPTION || '');
      setCndSortOrder(editing.SORT_ORDER || '1');
      setCndIsActive(isTruthyString(editing.IS_ACTIVE) ? 'True' : 'False');
    } else {
      setCndCode('');
      setCndName('');
      setCndDesc('');
      setCndSortOrder(String((db.ASSET_CONDITIONS ?? []).length + 1));
      setCndIsActive('True');
    }
    setFormModal({ type: 'condition', editing });
  };

  const openAddForCurrentTab = () => {
    if (activeTab === 'categories') openCategoryForm(null);
    else if (activeTab === 'subcategories') openSubcategoryForm(null);
    else if (activeTab === 'locations') openLocationForm(null);
    else if (activeTab === 'departments') openDepartmentForm(null);
    else if (activeTab === 'statuses') openStatusForm(null);
    else if (activeTab === 'conditions') openConditionForm(null);
    else openEmployeeForm(null);
  };

  // Submit Handlers
  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = catCode.trim().toUpperCase();
    const cleanName = catName.trim();
    if (!cleanCode || !cleanName) {
      setFormError('Kode Kategori dan Nama Kategori wajib diisi.');
      return;
    }
    const editing = formModal?.type === 'category' ? formModal.editing : null;
    const duplicate = db.ASSET_CATEGORIES.some(
      (c) => c.CATEGORY_CODE.trim().toUpperCase() === cleanCode && c.CATEGORY_ID !== editing?.CATEGORY_ID
    );
    if (duplicate) {
      setFormError(`Kode Kategori "${cleanCode}" sudah digunakan. Gunakan kode unik lainnya.`);
      return;
    }

    const record: CategoryRecord = {
      CATEGORY_ID: editing ? editing.CATEGORY_ID : generateId('CAT'),
      CATEGORY_CODE: cleanCode,
      CATEGORY_NAME: cleanName,
      SPEC_SHEET_NAME: catSpecSheet || 'ASSET_OFFICE_EQUIPMENT',
      DESCRIPTION: catDescription.trim(),
      IS_ACTIVE: catIsActive,
      SORT_ORDER: catSortOrder.trim() || String(db.ASSET_CATEGORIES.length + 1),
      CREATED_AT: editing?.CREATED_AT || '',
      CREATED_BY: editing?.CREATED_BY || '',
      UPDATED_AT: editing?.UPDATED_AT || '',
      UPDATED_BY: editing?.UPDATED_BY || '',
    };
    setFormModal(null);
    onSaveCategory(record, Boolean(editing));
  };

  const handleSubcategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = subCode.trim().toUpperCase();
    const cleanName = subName.trim();
    if (!subCategoryId) {
      setFormError('Pilih Kategori Aset induk terlebih dahulu.');
      return;
    }
    if (!cleanCode || !cleanName) {
      setFormError('Kode Subkategori dan Nama Subkategori wajib diisi.');
      return;
    }
    const editing = formModal?.type === 'subcategory' ? formModal.editing : null;
    const duplicate = db.ASSET_SUBCATEGORIES.some(
      (s) =>
        s.SUBCATEGORY_CODE.trim().toUpperCase() === cleanCode &&
        s.SUBCATEGORY_ID !== editing?.SUBCATEGORY_ID
    );
    if (duplicate) {
      setFormError(`Kode Subkategori "${cleanCode}" sudah digunakan. Gunakan kode unik lainnya.`);
      return;
    }

    const record: SubcategoryRecord = {
      SUBCATEGORY_ID: editing ? editing.SUBCATEGORY_ID : generateId('SUB'),
      CATEGORY_ID: subCategoryId,
      SUBCATEGORY_CODE: cleanCode,
      SUBCATEGORY_NAME: cleanName,
      IS_ACTIVE: subIsActive,
      SORT_ORDER: subSortOrder.trim() || '1',
    };
    setFormModal(null);
    onSaveSubcategory(record, Boolean(editing));
  };

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = locCode.trim().toUpperCase();
    const cleanName = locName.trim();
    if (!cleanCode || !cleanName) {
      setFormError('Kode Lokasi dan Nama Lokasi wajib diisi.');
      return;
    }
    const editing = formModal?.type === 'location' ? formModal.editing : null;
    const duplicate = db.ASSET_LOCATIONS.some(
      (l) => l.LOCATION_CODE.trim().toUpperCase() === cleanCode && l.LOCATION_ID !== editing?.LOCATION_ID
    );
    if (duplicate) {
      setFormError(`Kode Lokasi "${cleanCode}" sudah terdaftar.`);
      return;
    }

    const record: LocationRecord = {
      LOCATION_ID: editing ? editing.LOCATION_ID : generateId('LOC'),
      LOCATION_CODE: cleanCode,
      LOCATION_NAME: cleanName,
      LOCATION_TYPE: locType,
      PARENT_LOCATION_ID: editing?.PARENT_LOCATION_ID || '',
      ADDRESS: locAddress.trim(),
      PROVINCE: locProvince.trim(),
      CITY_REGENCY: locCity.trim(),
      DISTRICT: locDistrict.trim(),
      VILLAGE: locVillage.trim(),
      BUILDING: locBuilding.trim(),
      FLOOR: locFloor.trim(),
      ROOM_AREA: locRoom.trim(),
      NOTES: locNotes.trim(),
      IS_ACTIVE: locIsActive,
      CREATED_AT: editing?.CREATED_AT || '',
      CREATED_BY: editing?.CREATED_BY || '',
      UPDATED_AT: editing?.UPDATED_AT || '',
      UPDATED_BY: editing?.UPDATED_BY || '',
    };
    setFormModal(null);
    onSaveLocation(record, Boolean(editing));
  };

  const handleDepartmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = deptCode.trim().toUpperCase();
    const cleanName = deptName.trim();
    if (!cleanCode || !cleanName) {
      setFormError('Kode Departemen dan Nama Departemen wajib diisi.');
      return;
    }
    const editing = formModal?.type === 'department' ? formModal.editing : null;
    const duplicate = db.DEPARTMENTS.some(
      (d) =>
        d.DEPARTMENT_CODE.trim().toUpperCase() === cleanCode &&
        d.DEPARTMENT_ID !== editing?.DEPARTMENT_ID
    );
    if (duplicate) {
      setFormError(`Kode Departemen "${cleanCode}" sudah terdaftar.`);
      return;
    }

    const record: DepartmentRecord = {
      DEPARTMENT_ID: editing ? editing.DEPARTMENT_ID : generateId('DEPT'),
      DEPARTMENT_CODE: cleanCode,
      DEPARTMENT_NAME: cleanName,
      PARENT_DEPARTMENT_ID: deptParentId,
      DESCRIPTION: deptDesc.trim(),
      IS_ACTIVE: deptIsActive,
      CREATED_AT: editing?.CREATED_AT || '',
      CREATED_BY: editing?.CREATED_BY || '',
      UPDATED_AT: editing?.UPDATED_AT || '',
      UPDATED_BY: editing?.UPDATED_BY || '',
    };
    setFormModal(null);
    onSaveDepartment(record, Boolean(editing));
  };

  const handleEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = empCode.trim().toUpperCase();
    const cleanName = empName.trim();
    if (!cleanCode || !cleanName) {
      setFormError('Kode / NIK Karyawan dan Nama Karyawan wajib diisi.');
      return;
    }
    const editing = formModal?.type === 'employee' ? formModal.editing : null;
    const duplicate = db.EMPLOYEES.some(
      (em) =>
        em.EMPLOYEE_CODE.trim().toUpperCase() === cleanCode &&
        em.EMPLOYEE_ID !== editing?.EMPLOYEE_ID
    );
    if (duplicate) {
      setFormError(`Kode Karyawan "${cleanCode}" sudah terdaftar.`);
      return;
    }

    const record: EmployeeRecord = {
      EMPLOYEE_ID: editing ? editing.EMPLOYEE_ID : generateId('EMP'),
      EMPLOYEE_CODE: cleanCode,
      EMPLOYEE_NAME: cleanName,
      DEPARTMENT_ID: empDeptId,
      POSITION: empPosition.trim(),
      EMPLOYMENT_STATUS: empStatus,
      IS_ACTIVE: empIsActive,
      CREATED_AT: editing?.CREATED_AT || '',
      CREATED_BY: editing?.CREATED_BY || '',
      UPDATED_AT: editing?.UPDATED_AT || '',
      UPDATED_BY: editing?.UPDATED_BY || '',
    };
    setFormModal(null);
    onSaveEmployee(record, Boolean(editing));
  };

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = stsCode.trim().toUpperCase().replace(/\s+/g, '_');
    const cleanName = stsName.trim();
    if (!cleanCode || !cleanName) {
      setFormError('Kode Status dan Nama Status Operasional wajib diisi.');
      return;
    }
    const editing = formModal?.type === 'status' ? formModal.editing : null;
    const duplicate = (db.ASSET_STATUSES ?? []).some(
      (s) => s.STATUS_CODE.trim().toUpperCase() === cleanCode && s.STATUS_ID !== editing?.STATUS_ID
    );
    if (duplicate) {
      setFormError(`Kode Status "${cleanCode}" sudah terdaftar.`);
      return;
    }

    const record: AssetStatusRecord = {
      STATUS_ID: editing ? editing.STATUS_ID : generateId('STS'),
      STATUS_CODE: cleanCode,
      STATUS_NAME: cleanName,
      DESCRIPTION: stsDesc.trim(),
      SORT_ORDER: stsSortOrder.trim() || String((db.ASSET_STATUSES ?? []).length + 1),
      IS_ACTIVE: stsIsActive,
      CREATED_AT: editing?.CREATED_AT || '',
      CREATED_BY: editing?.CREATED_BY || '',
      UPDATED_AT: editing?.UPDATED_AT || '',
      UPDATED_BY: editing?.UPDATED_BY || '',
    };
    setFormModal(null);
    onSaveAssetStatus(record, Boolean(editing));
  };

  const handleConditionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = cndCode.trim().toUpperCase().replace(/\s+/g, '_');
    const cleanName = cndName.trim();
    if (!cleanCode || !cleanName) {
      setFormError('Kode Kondisi dan Nama Kondisi Fisik wajib diisi.');
      return;
    }
    const editing = formModal?.type === 'condition' ? formModal.editing : null;
    const duplicate = (db.ASSET_CONDITIONS ?? []).some(
      (c) =>
        c.CONDITION_CODE.trim().toUpperCase() === cleanCode &&
        c.CONDITION_ID !== editing?.CONDITION_ID
    );
    if (duplicate) {
      setFormError(`Kode Kondisi "${cleanCode}" sudah terdaftar.`);
      return;
    }

    const record: AssetConditionRecord = {
      CONDITION_ID: editing ? editing.CONDITION_ID : generateId('CND'),
      CONDITION_CODE: cleanCode,
      CONDITION_NAME: cleanName,
      DESCRIPTION: cndDesc.trim(),
      SORT_ORDER: cndSortOrder.trim() || String((db.ASSET_CONDITIONS ?? []).length + 1),
      IS_ACTIVE: cndIsActive,
      CREATED_AT: editing?.CREATED_AT || '',
      CREATED_BY: editing?.CREATED_BY || '',
      UPDATED_AT: editing?.UPDATED_AT || '',
      UPDATED_BY: editing?.UPDATED_BY || '',
    };
    setFormModal(null);
    onSaveAssetCondition(record, Boolean(editing));
  };

  const currentTabMeta = TAB_CONFIG.find((t) => t.id === activeTab) ?? TAB_CONFIG[0];

  // Active tab KPI summary numbers
  const summaryStats = useMemo(() => {
    if (activeTab === 'categories') {
      const total = db.ASSET_CATEGORIES.length;
      const active = db.ASSET_CATEGORIES.filter((c) => isTruthyString(c.IS_ACTIVE)).length;
      const linkedSubs = db.ASSET_SUBCATEGORIES.length;
      return [
        { label: 'Total Kategori', value: total },
        { label: 'Kategori Aktif', value: active },
        { label: 'Nonaktif', value: total - active },
        { label: 'Total Subkategori', value: linkedSubs },
      ];
    }
    if (activeTab === 'subcategories') {
      const total = db.ASSET_SUBCATEGORIES.length;
      const active = db.ASSET_SUBCATEGORIES.filter((s) => isTruthyString(s.IS_ACTIVE)).length;
      const parentsUsed = new Set(db.ASSET_SUBCATEGORIES.map((s) => s.CATEGORY_ID)).size;
      return [
        { label: 'Total Subkategori', value: total },
        { label: 'Subkategori Aktif', value: active },
        { label: 'Nonaktif', value: total - active },
        { label: 'Kategori Induk', value: parentsUsed },
      ];
    }
    if (activeTab === 'locations') {
      const total = db.ASSET_LOCATIONS.length;
      const active = db.ASSET_LOCATIONS.filter((l) => isTruthyString(l.IS_ACTIVE)).length;
      const types = new Set(db.ASSET_LOCATIONS.map((l) => l.LOCATION_TYPE).filter(Boolean)).size;
      return [
        { label: 'Total Lokasi', value: total },
        { label: 'Lokasi Aktif', value: active },
        { label: 'Nonaktif', value: total - active },
        { label: 'Tipe Lokasi', value: types },
      ];
    }
    if (activeTab === 'departments') {
      const total = db.DEPARTMENTS.length;
      const active = db.DEPARTMENTS.filter((d) => isTruthyString(d.IS_ACTIVE)).length;
      return [
        { label: 'Total Departemen', value: total },
        { label: 'Departemen Aktif', value: active },
        { label: 'Nonaktif', value: total - active },
        { label: 'Total Karyawan / PIC', value: db.EMPLOYEES.length },
      ];
    }
    if (activeTab === 'statuses') {
      const list = db.ASSET_STATUSES ?? [];
      const total = list.length;
      const active = list.filter((s) => isTruthyString(s.IS_ACTIVE)).length;
      return [
        { label: 'Total Status', value: total },
        { label: 'Status Aktif', value: active },
        { label: 'Nonaktif', value: total - active },
        { label: 'Total Aset Tercatat', value: db.ASSETS.length },
      ];
    }
    if (activeTab === 'conditions') {
      const list = db.ASSET_CONDITIONS ?? [];
      const total = list.length;
      const active = list.filter((c) => isTruthyString(c.IS_ACTIVE)).length;
      return [
        { label: 'Total Kondisi', value: total },
        { label: 'Kondisi Aktif', value: active },
        { label: 'Nonaktif', value: total - active },
        { label: 'Total Aset Tercatat', value: db.ASSETS.length },
      ];
    }
    const total = db.EMPLOYEES.length;
    const active = db.EMPLOYEES.filter((e) => isTruthyString(e.IS_ACTIVE)).length;
    return [
      { label: 'Total Karyawan / PIC', value: total },
      { label: 'Karyawan Aktif', value: active },
      { label: 'Nonaktif', value: total - active },
      { label: 'Total Departemen', value: db.DEPARTMENTS.length },
    ];
  }, [activeTab, db]);

  const addButtonLabel =
    activeTab === 'categories'
      ? 'Tambah Kategori'
      : activeTab === 'subcategories'
        ? 'Tambah Subkategori'
        : activeTab === 'locations'
          ? 'Tambah Lokasi'
          : activeTab === 'departments'
            ? 'Tambah Departemen'
            : activeTab === 'statuses'
              ? 'Tambah Status'
              : activeTab === 'conditions'
                ? 'Tambah Kondisi'
                : 'Tambah Karyawan';

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#0F294A] tracking-tight">
            Master {currentTabMeta.label}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{currentTabMeta.description}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline-block font-mono text-xs text-slate-500 bg-white border border-slate-200 px-2.5 py-1.5 rounded-md">
            Sheet: {currentTabMeta.sheetName}
          </span>
          {canManageMaster && (
            <button
              type="button"
              onClick={openAddForCurrentTab}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-blue-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{addButtonLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Master Data Sub-Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-1.5 flex items-center gap-1 overflow-x-auto sm:flex-wrap min-w-0 max-w-full">
        {TAB_CONFIG.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const count =
            tab.id === 'categories'
              ? db.ASSET_CATEGORIES.length
              : tab.id === 'subcategories'
                ? db.ASSET_SUBCATEGORIES.length
                : tab.id === 'locations'
                  ? db.ASSET_LOCATIONS.length
                  : tab.id === 'departments'
                    ? db.DEPARTMENTS.length
                    : tab.id === 'statuses'
                      ? (db.ASSET_STATUSES ?? []).length
                      : tab.id === 'conditions'
                        ? (db.ASSET_CONDITIONS ?? []).length
                        : db.EMPLOYEES.length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabSwitch(tab.id)}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {!canManageMaster && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-600">
          Mode Baca Saja (Role <span className="font-mono font-semibold text-[#0F294A]">{role}</span>): Anda dapat melihat detail seluruh data master, namun tidak memiliki izin Tambah, Edit, atau Hapus.
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryStats.map((stat) => (
          <div key={stat.label} className="bg-white border border-slate-200 rounded-lg px-4 py-3">
            <div className="text-xs font-medium text-slate-500">{stat.label}</div>
            <div className="text-2xl font-semibold text-[#0F294A] mt-1 tabular-nums">
              {stat.value.toLocaleString('id-ID')}
            </div>
          </div>
        ))}
      </div>

      {/* Main Filter & Data Table Card */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {/* Toolbar */}
        <div className="px-3.5 sm:px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center gap-2.5 min-w-0">
          <div className="relative w-full md:flex-1 md:min-w-[200px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={`Cari kode atau nama ${currentTabMeta.label.toLowerCase()}...`}
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1D4ED8]"
            />
          </div>

          {activeTab === 'subcategories' && (
            <select
              value={subCategoryParentFilter}
              onChange={(e) => {
                setSubCategoryParentFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Kategori Induk"
              className="w-full md:w-auto px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-700 md:max-w-[240px]"
            >
              <option value="">Semua Kategori Induk</option>
              {db.ASSET_CATEGORIES.map((cat) => (
                <option key={cat.CATEGORY_ID} value={cat.CATEGORY_ID}>
                  {cat.CATEGORY_CODE} — {cat.CATEGORY_NAME}
                </option>
              ))}
            </select>
          )}

          {activeTab === 'locations' && (
            <select
              value={locationTypeFilter}
              onChange={(e) => {
                setLocationTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Tipe Lokasi"
              className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
            >
              <option value="">Semua Tipe Lokasi</option>
              {LOCATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}

          {activeTab === 'employees' && (
            <select
              value={employeeDeptFilter}
              onChange={(e) => {
                setEmployeeDeptFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Departemen"
              className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-700 md:max-w-[220px]"
            >
              <option value="">Semua Departemen</option>
              {db.DEPARTMENTS.map((d) => (
                <option key={d.DEPARTMENT_ID} value={d.DEPARTMENT_ID}>
                  {d.DEPARTMENT_NAME}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
              setPage(1);
            }}
            aria-label="Filter Status"
            className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          {activeTab === 'categories' && (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-semibold w-14">Urut</th>
                  <th className="px-4 py-2.5 font-semibold">Kode</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Kategori</th>
                  <th className="px-4 py-2.5 font-semibold">Sheet Spesifikasi 1:1</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Subkategori</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aset</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedCategories.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada data kategori yang sesuai dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  pagedCategories.map((cat) => {
                    const active = isTruthyString(cat.IS_ACTIVE);
                    return (
                      <tr key={cat.CATEGORY_ID} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                          {cat.SORT_ORDER || '-'}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0F294A]">
                          {cat.CATEGORY_CODE}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{cat.CATEGORY_NAME}</div>
                          {cat.DESCRIPTION && (
                            <div className="text-xs text-slate-500 truncate max-w-xs">
                              {cat.DESCRIPTION}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {cat.SPEC_SHEET_NAME}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {subCountByCategory.get(cat.CATEGORY_ID) ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {assetCountByCategory.get(cat.CATEGORY_ID) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions
                            canManage={canManageMaster}
                            onView={() => setDetailModal({ type: 'category', item: cat })}
                            onEdit={() => openCategoryForm(cat)}
                            onDelete={() => onDeleteCategory(cat)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'subcategories' && (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-semibold w-14">Urut</th>
                  <th className="px-4 py-2.5 font-semibold">Kode Subkategori</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Subkategori</th>
                  <th className="px-4 py-2.5 font-semibold">Kategori Induk</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aset</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedSubcategories.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada data subkategori yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  pagedSubcategories.map((sub) => {
                    const active = isTruthyString(sub.IS_ACTIVE);
                    const parentCat = categoryMap.get(sub.CATEGORY_ID);
                    return (
                      <tr key={sub.SUBCATEGORY_ID} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                          {sub.SORT_ORDER || '-'}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0F294A]">
                          {sub.SUBCATEGORY_CODE}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {sub.SUBCATEGORY_NAME}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {parentCat ? (
                            <span>
                              <span className="font-mono text-xs text-slate-500 mr-1.5">
                                {parentCat.CATEGORY_CODE}
                              </span>
                              <span>{parentCat.CATEGORY_NAME}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-slate-400">{sub.CATEGORY_ID}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {assetCountBySubcategory.get(sub.SUBCATEGORY_ID) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions
                            canManage={canManageMaster}
                            onView={() => setDetailModal({ type: 'subcategory', item: sub })}
                            onEdit={() => openSubcategoryForm(sub)}
                            onDelete={() => onDeleteSubcategory(sub)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'locations' && (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-semibold">Kode</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Lokasi</th>
                  <th className="px-4 py-2.5 font-semibold">Tipe</th>
                  <th className="px-4 py-2.5 font-semibold">Gedung / Ruangan</th>
                  <th className="px-4 py-2.5 font-semibold">Kota / Provinsi</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aset</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedLocations.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data lokasi yang sesuai dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  pagedLocations.map((loc) => {
                    const active = isTruthyString(loc.IS_ACTIVE);
                    const buildingRoom = [loc.BUILDING, loc.FLOOR ? `Lt. ${loc.FLOOR}` : '', loc.ROOM_AREA]
                      .filter(Boolean)
                      .join(' · ');
                    const cityProv = [loc.CITY_REGENCY, loc.PROVINCE].filter(Boolean).join(', ');
                    return (
                      <tr key={loc.LOCATION_ID} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0F294A]">
                          {loc.LOCATION_CODE}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{loc.LOCATION_NAME}</div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {loc.LOCATION_TYPE || '-'}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{buildingRoom || '-'}</td>
                        <td className="px-4 py-2.5 text-slate-600">{cityProv || '-'}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {assetCountByLocation.get(loc.LOCATION_ID) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions
                            canManage={canManageMaster}
                            onView={() => setDetailModal({ type: 'location', item: loc })}
                            onEdit={() => openLocationForm(loc)}
                            onDelete={() => onDeleteLocation(loc)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'departments' && (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-semibold">Kode</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Departemen</th>
                  <th className="px-4 py-2.5 font-semibold">Departemen Induk</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Karyawan</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aset</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedDepartments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data departemen yang sesuai dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  pagedDepartments.map((dept) => {
                    const active = isTruthyString(dept.IS_ACTIVE);
                    const parentDept = departmentMap.get(dept.PARENT_DEPARTMENT_ID);
                    return (
                      <tr key={dept.DEPARTMENT_ID} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0F294A]">
                          {dept.DEPARTMENT_CODE}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{dept.DEPARTMENT_NAME}</div>
                          {dept.DESCRIPTION && (
                            <div className="text-xs text-slate-500 truncate max-w-xs">
                              {dept.DESCRIPTION}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {parentDept ? parentDept.DEPARTMENT_NAME : '-'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {employeeCountByDepartment.get(dept.DEPARTMENT_ID) ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {assetCountByDepartment.get(dept.DEPARTMENT_ID) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions
                            canManage={canManageMaster}
                            onView={() => setDetailModal({ type: 'department', item: dept })}
                            onEdit={() => openDepartmentForm(dept)}
                            onDelete={() => onDeleteDepartment(dept)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'statuses' && (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-semibold w-14">Urut</th>
                  <th className="px-4 py-2.5 font-semibold">Kode Status</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Status Operasional</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aset</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedStatuses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada data status operasional aset yang sesuai.
                    </td>
                  </tr>
                ) : (
                  pagedStatuses.map((sts) => {
                    const active = isTruthyString(sts.IS_ACTIVE);
                    return (
                      <tr key={sts.STATUS_ID} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                          {sts.SORT_ORDER || '-'}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0F294A]">
                          {sts.STATUS_CODE}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{sts.STATUS_NAME}</div>
                          {sts.DESCRIPTION && (
                            <div className="text-xs text-slate-500 truncate max-w-md">
                              {sts.DESCRIPTION}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {assetCountByStatus.get(sts.STATUS_CODE.trim().toUpperCase()) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions
                            canManage={canManageMaster}
                            onView={() => setDetailModal({ type: 'status', item: sts })}
                            onEdit={() => openStatusForm(sts)}
                            onDelete={() => onDeleteAssetStatus(sts)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'conditions' && (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-semibold w-14">Urut</th>
                  <th className="px-4 py-2.5 font-semibold">Kode Kondisi</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Kondisi Fisik</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aset</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedConditions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada data kondisi fisik aset yang sesuai.
                    </td>
                  </tr>
                ) : (
                  pagedConditions.map((cnd) => {
                    const active = isTruthyString(cnd.IS_ACTIVE);
                    return (
                      <tr key={cnd.CONDITION_ID} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                          {cnd.SORT_ORDER || '-'}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0F294A]">
                          {cnd.CONDITION_CODE}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{cnd.CONDITION_NAME}</div>
                          {cnd.DESCRIPTION && (
                            <div className="text-xs text-slate-500 truncate max-w-md">
                              {cnd.DESCRIPTION}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {assetCountByCondition.get(cnd.CONDITION_CODE.trim().toUpperCase()) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions
                            canManage={canManageMaster}
                            onView={() => setDetailModal({ type: 'condition', item: cnd })}
                            onEdit={() => openConditionForm(cnd)}
                            onDelete={() => onDeleteAssetCondition(cnd)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'employees' && (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-semibold">Kode / NIK</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Karyawan</th>
                  <th className="px-4 py-2.5 font-semibold">Departemen</th>
                  <th className="px-4 py-2.5 font-semibold">Jabatan</th>
                  <th className="px-4 py-2.5 font-semibold">Kepegawaian</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aset PIC</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data karyawan yang sesuai dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  pagedEmployees.map((emp) => {
                    const active = isTruthyString(emp.IS_ACTIVE);
                    const dept = departmentMap.get(emp.DEPARTMENT_ID);
                    return (
                      <tr key={emp.EMPLOYEE_ID} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0F294A]">
                          {emp.EMPLOYEE_CODE}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {emp.EMPLOYEE_NAME}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {dept ? dept.DEPARTMENT_NAME : emp.DEPARTMENT_ID || '-'}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{emp.POSITION || '-'}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {emp.EMPLOYMENT_STATUS || '-'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {assetCountByEmployee.get(emp.EMPLOYEE_ID) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions
                            canManage={canManageMaster}
                            onView={() => setDetailModal({ type: 'employee', item: emp })}
                            onEdit={() => openEmployeeForm(emp)}
                            onDelete={() => onDeleteEmployee(emp)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
          <div className="tabular-nums">
            Menampilkan{' '}
            <span className="font-semibold text-slate-900">
              {totalFilteredRows === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, totalFilteredRows)}
            </span>{' '}
            dari <span className="font-semibold text-slate-900">{totalFilteredRows}</span> data
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </button>
              <span className="px-2 font-mono tabular-nums text-slate-700">
                Hal {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* LIHAT (DETAIL) MODAL */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-base font-semibold text-[#0F294A]">
                  {detailModal.type === 'category' && 'Detail Kategori Aset'}
                  {detailModal.type === 'subcategory' && 'Detail Subkategori Aset'}
                  {detailModal.type === 'location' && 'Detail Lokasi Aset'}
                  {detailModal.type === 'department' && 'Detail Departemen'}
                  {detailModal.type === 'status' && 'Detail Status Operasional Aset'}
                  {detailModal.type === 'condition' && 'Detail Kondisi Fisik Aset'}
                  {detailModal.type === 'employee' && 'Detail Karyawan / PIC'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Informasi lengkap data master tersinkronisasi Google Sheets
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="Tutup detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {detailModal.type === 'category' && (
                <>
                  <DetailGrid
                    rows={[
                      { label: 'ID Kategori', value: detailModal.item.CATEGORY_ID, mono: true },
                      { label: 'Kode Kategori', value: detailModal.item.CATEGORY_CODE, mono: true },
                      { label: 'Nama Kategori', value: detailModal.item.CATEGORY_NAME },
                      { label: 'Sheet Spesifikasi 1:1', value: detailModal.item.SPEC_SHEET_NAME, mono: true },
                      { label: 'Urutan Tampil', value: detailModal.item.SORT_ORDER || '-', mono: true },
                      {
                        label: 'Status',
                        value: isTruthyString(detailModal.item.IS_ACTIVE) ? 'Aktif' : 'Nonaktif',
                      },
                      {
                        label: 'Jumlah Subkategori',
                        value: `${subCountByCategory.get(detailModal.item.CATEGORY_ID) ?? 0} subkategori`,
                      },
                      {
                        label: 'Jumlah Aset Terhubung',
                        value: `${assetCountByCategory.get(detailModal.item.CATEGORY_ID) ?? 0} aset`,
                      },
                      { label: 'Deskripsi', value: detailModal.item.DESCRIPTION || '-', full: true },
                    ]}
                  />
                  <AuditFooter
                    createdAt={detailModal.item.CREATED_AT}
                    createdBy={detailModal.item.CREATED_BY}
                    updatedAt={detailModal.item.UPDATED_AT}
                    updatedBy={detailModal.item.UPDATED_BY}
                  />
                </>
              )}

              {detailModal.type === 'subcategory' && (
                <DetailGrid
                  rows={[
                    { label: 'ID Subkategori', value: detailModal.item.SUBCATEGORY_ID, mono: true },
                    { label: 'Kode Subkategori', value: detailModal.item.SUBCATEGORY_CODE, mono: true },
                    { label: 'Nama Subkategori', value: detailModal.item.SUBCATEGORY_NAME },
                    {
                      label: 'Kategori Induk',
                      value: categoryMap.get(detailModal.item.CATEGORY_ID)
                        ? `${categoryMap.get(detailModal.item.CATEGORY_ID)!.CATEGORY_CODE} — ${categoryMap.get(detailModal.item.CATEGORY_ID)!.CATEGORY_NAME}`
                        : detailModal.item.CATEGORY_ID,
                    },
                    { label: 'Urutan Tampil', value: detailModal.item.SORT_ORDER || '-', mono: true },
                    {
                      label: 'Status',
                      value: isTruthyString(detailModal.item.IS_ACTIVE) ? 'Aktif' : 'Nonaktif',
                    },
                    {
                      label: 'Jumlah Aset Terhubung',
                      value: `${assetCountBySubcategory.get(detailModal.item.SUBCATEGORY_ID) ?? 0} aset`,
                    },
                  ]}
                />
              )}

              {detailModal.type === 'location' && (
                <>
                  <DetailGrid
                    rows={[
                      { label: 'ID Lokasi', value: detailModal.item.LOCATION_ID, mono: true },
                      { label: 'Kode Lokasi', value: detailModal.item.LOCATION_CODE, mono: true },
                      { label: 'Nama Lokasi', value: detailModal.item.LOCATION_NAME },
                      { label: 'Tipe Lokasi', value: detailModal.item.LOCATION_TYPE || '-' },
                      {
                        label: 'Status',
                        value: isTruthyString(detailModal.item.IS_ACTIVE) ? 'Aktif' : 'Nonaktif',
                      },
                      { label: 'Gedung', value: detailModal.item.BUILDING || '-' },
                      { label: 'Lantai', value: detailModal.item.FLOOR || '-' },
                      { label: 'Ruangan / Area', value: detailModal.item.ROOM_AREA || '-' },
                      {
                        label: 'Jumlah Aset di Lokasi',
                        value: `${assetCountByLocation.get(detailModal.item.LOCATION_ID) ?? 0} aset`,
                      },
                      { label: 'Provinsi', value: detailModal.item.PROVINCE || '-' },
                      { label: 'Kota / Kabupaten', value: detailModal.item.CITY_REGENCY || '-' },
                      { label: 'Kecamatan', value: detailModal.item.DISTRICT || '-' },
                      { label: 'Kelurahan / Desa', value: detailModal.item.VILLAGE || '-' },
                      { label: 'Alamat Lengkap', value: detailModal.item.ADDRESS || '-', full: true },
                      { label: 'Catatan', value: detailModal.item.NOTES || '-', full: true },
                    ]}
                  />
                  <AuditFooter
                    createdAt={detailModal.item.CREATED_AT}
                    createdBy={detailModal.item.CREATED_BY}
                    updatedAt={detailModal.item.UPDATED_AT}
                    updatedBy={detailModal.item.UPDATED_BY}
                  />
                </>
              )}

              {detailModal.type === 'department' && (
                <>
                  <DetailGrid
                    rows={[
                      { label: 'ID Departemen', value: detailModal.item.DEPARTMENT_ID, mono: true },
                      { label: 'Kode Departemen', value: detailModal.item.DEPARTMENT_CODE, mono: true },
                      { label: 'Nama Departemen', value: detailModal.item.DEPARTMENT_NAME },
                      {
                        label: 'Departemen Induk',
                        value: detailModal.item.PARENT_DEPARTMENT_ID
                          ? departmentMap.get(detailModal.item.PARENT_DEPARTMENT_ID)?.DEPARTMENT_NAME ||
                            detailModal.item.PARENT_DEPARTMENT_ID
                          : 'Tidak ada (Departemen Utama)',
                      },
                      {
                        label: 'Status',
                        value: isTruthyString(detailModal.item.IS_ACTIVE) ? 'Aktif' : 'Nonaktif',
                      },
                      {
                        label: 'Jumlah Karyawan / PIC',
                        value: `${employeeCountByDepartment.get(detailModal.item.DEPARTMENT_ID) ?? 0} orang`,
                      },
                      {
                        label: 'Jumlah Aset Terhubung',
                        value: `${assetCountByDepartment.get(detailModal.item.DEPARTMENT_ID) ?? 0} aset`,
                      },
                      { label: 'Deskripsi', value: detailModal.item.DESCRIPTION || '-', full: true },
                    ]}
                  />
                  <AuditFooter
                    createdAt={detailModal.item.CREATED_AT}
                    createdBy={detailModal.item.CREATED_BY}
                    updatedAt={detailModal.item.UPDATED_AT}
                    updatedBy={detailModal.item.UPDATED_BY}
                  />
                </>
              )}

              {detailModal.type === 'status' && (
                <>
                  <DetailGrid
                    rows={[
                      { label: 'ID Status', value: detailModal.item.STATUS_ID, mono: true },
                      { label: 'Kode Status', value: detailModal.item.STATUS_CODE, mono: true },
                      { label: 'Nama Status Operasional', value: detailModal.item.STATUS_NAME },
                      { label: 'Urutan Tampil', value: detailModal.item.SORT_ORDER || '-', mono: true },
                      {
                        label: 'Status Master',
                        value: isTruthyString(detailModal.item.IS_ACTIVE) ? 'Aktif' : 'Nonaktif',
                      },
                      {
                        label: 'Jumlah Aset Menggunakan Status Ini',
                        value: `${assetCountByStatus.get(detailModal.item.STATUS_CODE.trim().toUpperCase()) ?? 0} aset`,
                      },
                      { label: 'Deskripsi', value: detailModal.item.DESCRIPTION || '-', full: true },
                    ]}
                  />
                  <AuditFooter
                    createdAt={detailModal.item.CREATED_AT}
                    createdBy={detailModal.item.CREATED_BY}
                    updatedAt={detailModal.item.UPDATED_AT}
                    updatedBy={detailModal.item.UPDATED_BY}
                  />
                </>
              )}

              {detailModal.type === 'condition' && (
                <>
                  <DetailGrid
                    rows={[
                      { label: 'ID Kondisi', value: detailModal.item.CONDITION_ID, mono: true },
                      { label: 'Kode Kondisi', value: detailModal.item.CONDITION_CODE, mono: true },
                      { label: 'Nama Kondisi Fisik', value: detailModal.item.CONDITION_NAME },
                      { label: 'Urutan Tampil', value: detailModal.item.SORT_ORDER || '-', mono: true },
                      {
                        label: 'Status Master',
                        value: isTruthyString(detailModal.item.IS_ACTIVE) ? 'Aktif' : 'Nonaktif',
                      },
                      {
                        label: 'Jumlah Aset Dengan Kondisi Ini',
                        value: `${assetCountByCondition.get(detailModal.item.CONDITION_CODE.trim().toUpperCase()) ?? 0} aset`,
                      },
                      { label: 'Deskripsi', value: detailModal.item.DESCRIPTION || '-', full: true },
                    ]}
                  />
                  <AuditFooter
                    createdAt={detailModal.item.CREATED_AT}
                    createdBy={detailModal.item.CREATED_BY}
                    updatedAt={detailModal.item.UPDATED_AT}
                    updatedBy={detailModal.item.UPDATED_BY}
                  />
                </>
              )}

              {detailModal.type === 'employee' && (
                <>
                  <DetailGrid
                    rows={[
                      { label: 'ID Karyawan', value: detailModal.item.EMPLOYEE_ID, mono: true },
                      { label: 'Kode / NIK', value: detailModal.item.EMPLOYEE_CODE, mono: true },
                      { label: 'Nama Lengkap', value: detailModal.item.EMPLOYEE_NAME },
                      {
                        label: 'Departemen',
                        value:
                          departmentMap.get(detailModal.item.DEPARTMENT_ID)?.DEPARTMENT_NAME ||
                          detailModal.item.DEPARTMENT_ID ||
                          '-',
                      },
                      { label: 'Jabatan / Posisi', value: detailModal.item.POSITION || '-' },
                      { label: 'Status Kepegawaian', value: detailModal.item.EMPLOYMENT_STATUS || '-' },
                      {
                        label: 'Status Aktif',
                        value: isTruthyString(detailModal.item.IS_ACTIVE) ? 'Aktif' : 'Nonaktif',
                      },
                      {
                        label: 'Jumlah Aset Dipegang',
                        value: `${assetCountByEmployee.get(detailModal.item.EMPLOYEE_ID) ?? 0} aset`,
                      },
                    ]}
                  />
                  <AuditFooter
                    createdAt={detailModal.item.CREATED_AT}
                    createdBy={detailModal.item.CREATED_BY}
                    updatedAt={detailModal.item.UPDATED_AT}
                    updatedBy={detailModal.item.UPDATED_BY}
                  />
                </>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              {canManageMaster && (
                <button
                  type="button"
                  onClick={() => {
                    const current = detailModal;
                    setDetailModal(null);
                    if (current.type === 'category') openCategoryForm(current.item);
                    else if (current.type === 'subcategory') openSubcategoryForm(current.item);
                    else if (current.type === 'location') openLocationForm(current.item);
                    else if (current.type === 'department') openDepartmentForm(current.item);
                    else if (current.type === 'status') openStatusForm(current.item);
                    else if (current.type === 'condition') openConditionForm(current.item);
                    else openEmployeeForm(current.item);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Data</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAMBAH / EDIT FORM MODAL */}
      {formModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-base font-semibold text-[#0F294A]">
                  {formModal.type === 'category' &&
                    (formModal.editing ? 'Edit Kategori Aset' : 'Tambah Kategori Aset Baru')}
                  {formModal.type === 'subcategory' &&
                    (formModal.editing ? 'Edit Subkategori Aset' : 'Tambah Subkategori Aset Baru')}
                  {formModal.type === 'location' &&
                    (formModal.editing ? 'Edit Data Lokasi' : 'Tambah Lokasi Baru')}
                  {formModal.type === 'department' &&
                    (formModal.editing ? 'Edit Data Departemen' : 'Tambah Departemen Baru')}
                  {formModal.type === 'status' &&
                    (formModal.editing
                      ? 'Edit Status Operasional Aset'
                      : 'Tambah Status Operasional Aset Baru')}
                  {formModal.type === 'condition' &&
                    (formModal.editing
                      ? 'Edit Kondisi Fisik Aset'
                      : 'Tambah Kondisi Fisik Aset Baru')}
                  {formModal.type === 'employee' &&
                    (formModal.editing ? 'Edit Data Karyawan / PIC' : 'Tambah Karyawan / PIC Baru')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Perubahan akan disimpan dan disinkronkan langsung ke Google Sheets setelah konfirmasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="Tutup form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mx-5 mt-4 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
                {formError}
              </div>
            )}

            {formModal.type === 'category' && (
              <form onSubmit={handleCategorySubmit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Kode Kategori" required>
                    <input
                      type="text"
                      value={catCode}
                      onChange={(e) => setCatCode(e.target.value)}
                      placeholder="Contoh: IT-EQP atau PERALATAN"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Nama Kategori Aset" required>
                    <input
                      type="text"
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="Contoh: Peralatan IT & Komputer"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Sheet Spesifikasi 1:1 (Google Sheets)" required>
                    <select
                      value={catSpecSheet}
                      onChange={(e) => setCatSpecSheet(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {SPEC_SHEET_OPTIONS.map((sheet) => (
                        <option key={sheet} value={sheet}>
                          {sheet}
                        </option>
                      ))}
                    </select>
                  </FieldLabel>

                  <div className="grid grid-cols-2 gap-3">
                    <FieldLabel label="Urutan Tampil">
                      <input
                        type="number"
                        min={1}
                        value={catSortOrder}
                        onChange={(e) => setCatSortOrder(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </FieldLabel>

                    <FieldLabel label="Status">
                      <select
                        value={catIsActive}
                        onChange={(e) => setCatIsActive(e.target.value)}
                        className={INPUT_CLS}
                      >
                        <option value="True">Aktif</option>
                        <option value="False">Nonaktif</option>
                      </select>
                    </FieldLabel>
                  </div>

                  <div className="sm:col-span-2">
                    <FieldLabel label="Deskripsi Kategori">
                      <textarea
                        rows={3}
                        value={catDescription}
                        onChange={(e) => setCatDescription(e.target.value)}
                        placeholder="Penjelasan cakupan aset dalam kategori ini..."
                        className={INPUT_CLS}
                      />
                    </FieldLabel>
                  </div>
                </div>
                <FormFooter
                  isEdit={Boolean(formModal.editing)}
                  onCancel={() => setFormModal(null)}
                />
              </form>
            )}

            {formModal.type === 'subcategory' && (
              <form onSubmit={handleSubcategorySubmit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <FieldLabel label="Kategori Aset Induk" required>
                      <select
                        value={subCategoryId}
                        onChange={(e) => setSubCategoryId(e.target.value)}
                        className={INPUT_CLS}
                        required
                      >
                        <option value="">-- Pilih Kategori Induk --</option>
                        {db.ASSET_CATEGORIES.map((cat) => (
                          <option key={cat.CATEGORY_ID} value={cat.CATEGORY_ID}>
                            {cat.CATEGORY_CODE} — {cat.CATEGORY_NAME}
                          </option>
                        ))}
                      </select>
                    </FieldLabel>
                  </div>

                  <FieldLabel label="Kode Subkategori" required>
                    <input
                      type="text"
                      value={subCode}
                      onChange={(e) => setSubCode(e.target.value)}
                      placeholder="Contoh: LAPTOP atau PRINTER"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Nama Subkategori" required>
                    <input
                      type="text"
                      value={subName}
                      onChange={(e) => setSubName(e.target.value)}
                      placeholder="Contoh: Laptop Kerja"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Urutan Tampil">
                    <input
                      type="number"
                      min={1}
                      value={subSortOrder}
                      onChange={(e) => setSubSortOrder(e.target.value)}
                      className={INPUT_CLS}
                    />
                  </FieldLabel>

                  <FieldLabel label="Status">
                    <select
                      value={subIsActive}
                      onChange={(e) => setSubIsActive(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="True">Aktif</option>
                      <option value="False">Nonaktif</option>
                    </select>
                  </FieldLabel>
                </div>
                <FormFooter
                  isEdit={Boolean(formModal.editing)}
                  onCancel={() => setFormModal(null)}
                />
              </form>
            )}

            {formModal.type === 'location' && (
              <form onSubmit={handleLocationSubmit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Kode Lokasi (Otomatis / Manual)" required>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={locCode}
                        onChange={(e) => {
                          setLocCode(e.target.value);
                          setIsLocCodeManual(true);
                        }}
                        placeholder="Contoh: LOC-KTR-001"
                        className={`${INPUT_CLS} font-mono`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setLocCode(generateNextLocationCode(db.ASSET_LOCATIONS, locType));
                          setIsLocCodeManual(false);
                        }}
                        title="Buat ulang kode lokasi otomatis sesuai tipe lokasi"
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Auto</span>
                      </button>
                    </div>
                  </FieldLabel>

                  <FieldLabel label="Nama Lokasi" required>
                    <input
                      type="text"
                      value={locName}
                      onChange={(e) => setLocName(e.target.value)}
                      placeholder="Contoh: Kantor Pusat Jakarta"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Tipe Lokasi">
                    <select
                      value={locType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setLocType(nextType);
                        if (!formModal.editing && !isLocCodeManual) {
                          setLocCode(generateNextLocationCode(db.ASSET_LOCATIONS, nextType));
                        }
                      }}
                      className={INPUT_CLS}
                    >
                      {LOCATION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </FieldLabel>

                  <FieldLabel label="Gedung">
                    <input
                      type="text"
                      value={locBuilding}
                      onChange={(e) => setLocBuilding(e.target.value)}
                      placeholder="Contoh: Gedung A"
                      className={INPUT_CLS}
                    />
                  </FieldLabel>

                  <FieldLabel label="Lantai">
                    <input
                      type="text"
                      value={locFloor}
                      onChange={(e) => setLocFloor(e.target.value)}
                      placeholder="Contoh: 3"
                      className={INPUT_CLS}
                    />
                  </FieldLabel>

                  <FieldLabel label="Ruangan / Area">
                    <input
                      type="text"
                      value={locRoom}
                      onChange={(e) => setLocRoom(e.target.value)}
                      placeholder="Contoh: Ruang Server"
                      className={INPUT_CLS}
                    />
                  </FieldLabel>

                  {/* Wilayah Administratif Indonesia (Otomatis Berjenjang / Manual) */}
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                    <div className="text-xs font-semibold text-[#0F294A]">
                      Wilayah Administratif (Provinsi · Kota/Kab · Kecamatan · Kelurahan/Desa)
                    </div>
                    <button
                      type="button"
                      onClick={() => setWilayahManualMode((prev) => !prev)}
                      className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {wilayahManualMode ? 'Gunakan Pilihan Otomatis' : 'Ketik Manual'}
                    </button>
                  </div>

                  {wilayahError && !wilayahManualMode && (
                    <div className="sm:col-span-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 flex items-center justify-between gap-2">
                      <span>{wilayahError}</span>
                      <button
                        type="button"
                        onClick={() => setWilayahManualMode(true)}
                        className="font-semibold underline shrink-0 cursor-pointer"
                      >
                        Ketik Manual
                      </button>
                    </div>
                  )}

                  {wilayahManualMode ? (
                    <>
                      <FieldLabel label="Provinsi">
                        <input
                          type="text"
                          value={locProvince}
                          onChange={(e) => setLocProvince(e.target.value)}
                          placeholder="Contoh: DKI Jakarta"
                          className={INPUT_CLS}
                        />
                      </FieldLabel>

                      <FieldLabel label="Kota / Kabupaten">
                        <input
                          type="text"
                          value={locCity}
                          onChange={(e) => setLocCity(e.target.value)}
                          placeholder="Contoh: Jakarta Selatan"
                          className={INPUT_CLS}
                        />
                      </FieldLabel>

                      <FieldLabel label="Kecamatan">
                        <input
                          type="text"
                          value={locDistrict}
                          onChange={(e) => setLocDistrict(e.target.value)}
                          placeholder="Contoh: Setiabudi"
                          className={INPUT_CLS}
                        />
                      </FieldLabel>

                      <FieldLabel label="Kelurahan / Desa">
                        <input
                          type="text"
                          value={locVillage}
                          onChange={(e) => setLocVillage(e.target.value)}
                          placeholder="Contoh: Kuningan Timur"
                          className={INPUT_CLS}
                        />
                      </FieldLabel>
                    </>
                  ) : (
                    <>
                      <FieldLabel label="Provinsi">
                        <div className="relative">
                          <select
                            value={selectedProvinceCode}
                            onChange={(e) => void handleProvinceSelect(e.target.value)}
                            disabled={loadingProvinces}
                            className={INPUT_CLS}
                          >
                            <option value="">
                              {loadingProvinces
                                ? 'Memuat daftar provinsi...'
                                : locProvince && !selectedProvinceCode
                                  ? `${locProvince} (Tersimpan — pilih ulang untuk ubah)`
                                  : '-- Pilih Provinsi --'}
                            </option>
                            {provinces.map((p) => (
                              <option key={p.code} value={p.code}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          {loadingProvinces && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400 absolute right-8 top-3 pointer-events-none" />
                          )}
                        </div>
                      </FieldLabel>

                      <FieldLabel label="Kota / Kabupaten">
                        <div className="relative">
                          <select
                            value={selectedRegencyCode}
                            onChange={(e) => void handleRegencySelect(e.target.value)}
                            disabled={!selectedProvinceCode || loadingRegencies}
                            className={INPUT_CLS}
                          >
                            <option value="">
                              {loadingRegencies
                                ? 'Memuat kota/kabupaten...'
                                : !selectedProvinceCode
                                  ? locCity
                                    ? `${locCity} (Pilih provinsi dulu untuk ubah)`
                                    : '-- Pilih Provinsi Terlebih Dahulu --'
                                  : '-- Pilih Kota / Kabupaten --'}
                            </option>
                            {regencies.map((r) => (
                              <option key={r.code} value={r.code}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                          {loadingRegencies && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400 absolute right-8 top-3 pointer-events-none" />
                          )}
                        </div>
                      </FieldLabel>

                      <FieldLabel label="Kecamatan">
                        <div className="relative">
                          <select
                            value={selectedDistrictCode}
                            onChange={(e) => void handleDistrictSelect(e.target.value)}
                            disabled={!selectedRegencyCode || loadingDistricts}
                            className={INPUT_CLS}
                          >
                            <option value="">
                              {loadingDistricts
                                ? 'Memuat kecamatan...'
                                : !selectedRegencyCode
                                  ? locDistrict
                                    ? `${locDistrict} (Pilih kota/kab dulu untuk ubah)`
                                    : '-- Pilih Kota / Kabupaten Terlebih Dahulu --'
                                  : '-- Pilih Kecamatan --'}
                            </option>
                            {districts.map((d) => (
                              <option key={d.code} value={d.code}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                          {loadingDistricts && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400 absolute right-8 top-3 pointer-events-none" />
                          )}
                        </div>
                      </FieldLabel>

                      <FieldLabel label="Kelurahan / Desa">
                        <div className="relative">
                          <select
                            value={locVillage}
                            onChange={(e) => setLocVillage(e.target.value)}
                            disabled={!selectedDistrictCode || loadingVillages}
                            className={INPUT_CLS}
                          >
                            <option value="">
                              {loadingVillages
                                ? 'Memuat kelurahan/desa...'
                                : !selectedDistrictCode
                                  ? locVillage
                                    ? `${locVillage} (Pilih kecamatan dulu untuk ubah)`
                                    : '-- Pilih Kecamatan Terlebih Dahulu --'
                                  : '-- Pilih Kelurahan / Desa --'}
                            </option>
                            {villages.map((v) => (
                              <option key={v.code} value={v.name}>
                                {v.name}
                              </option>
                            ))}
                            {locVillage &&
                              selectedDistrictCode &&
                              !villages.some((v) => v.name === locVillage) && (
                                <option value={locVillage}>{locVillage}</option>
                              )}
                          </select>
                          {loadingVillages && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400 absolute right-8 top-3 pointer-events-none" />
                          )}
                        </div>
                      </FieldLabel>
                    </>
                  )}

                  <div className="sm:col-span-2">
                    <FieldLabel label="Alamat Lengkap">
                      <input
                        type="text"
                        value={locAddress}
                        onChange={(e) => setLocAddress(e.target.value)}
                        placeholder="Jl. HR Rasuna Said Kav. ..."
                        className={INPUT_CLS}
                      />
                    </FieldLabel>
                  </div>

                  <FieldLabel label="Status">
                    <select
                      value={locIsActive}
                      onChange={(e) => setLocIsActive(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="True">Aktif</option>
                      <option value="False">Nonaktif</option>
                    </select>
                  </FieldLabel>

                  <FieldLabel label="Catatan">
                    <input
                      type="text"
                      value={locNotes}
                      onChange={(e) => setLocNotes(e.target.value)}
                      placeholder="Catatan tambahan lokasi"
                      className={INPUT_CLS}
                    />
                  </FieldLabel>
                </div>
                <FormFooter
                  isEdit={Boolean(formModal.editing)}
                  onCancel={() => setFormModal(null)}
                />
              </form>
            )}

            {formModal.type === 'department' && (
              <form onSubmit={handleDepartmentSubmit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Kode Departemen" required>
                    <input
                      type="text"
                      value={deptCode}
                      onChange={(e) => setDeptCode(e.target.value)}
                      placeholder="Contoh: DEPT-IT"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Nama Departemen" required>
                    <input
                      type="text"
                      value={deptName}
                      onChange={(e) => setDeptName(e.target.value)}
                      placeholder="Contoh: Teknologi Informasi"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Departemen Induk (Opsional)">
                    <select
                      value={deptParentId}
                      onChange={(e) => setDeptParentId(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="">-- Tidak Ada (Departemen Utama) --</option>
                      {db.DEPARTMENTS.filter(
                        (d) => d.DEPARTMENT_ID !== formModal.editing?.DEPARTMENT_ID
                      ).map((d) => (
                        <option key={d.DEPARTMENT_ID} value={d.DEPARTMENT_ID}>
                          {d.DEPARTMENT_CODE} — {d.DEPARTMENT_NAME}
                        </option>
                      ))}
                    </select>
                  </FieldLabel>

                  <FieldLabel label="Status">
                    <select
                      value={deptIsActive}
                      onChange={(e) => setDeptIsActive(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="True">Aktif</option>
                      <option value="False">Nonaktif</option>
                    </select>
                  </FieldLabel>

                  <div className="sm:col-span-2">
                    <FieldLabel label="Deskripsi Departemen">
                      <textarea
                        rows={3}
                        value={deptDesc}
                        onChange={(e) => setDeptDesc(e.target.value)}
                        placeholder="Tugas, fungsi, atau ruang lingkup departemen..."
                        className={INPUT_CLS}
                      />
                    </FieldLabel>
                  </div>
                </div>
                <FormFooter
                  isEdit={Boolean(formModal.editing)}
                  onCancel={() => setFormModal(null)}
                />
              </form>
            )}

            {formModal.type === 'status' && (
              <form onSubmit={handleStatusSubmit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Kode Status Operasional" required>
                    <input
                      type="text"
                      value={stsCode}
                      onChange={(e) => setStsCode(e.target.value)}
                      placeholder="Contoh: AKTIF, PERBAIKAN, DIPINJAM"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Nama Status Operasional" required>
                    <input
                      type="text"
                      value={stsName}
                      onChange={(e) => setStsName(e.target.value)}
                      placeholder="Contoh: Aktif / Digunakan"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Urutan Tampil">
                    <input
                      type="number"
                      min={1}
                      value={stsSortOrder}
                      onChange={(e) => setStsSortOrder(e.target.value)}
                      className={INPUT_CLS}
                    />
                  </FieldLabel>

                  <FieldLabel label="Status">
                    <select
                      value={stsIsActive}
                      onChange={(e) => setStsIsActive(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="True">Aktif</option>
                      <option value="False">Nonaktif</option>
                    </select>
                  </FieldLabel>

                  <div className="sm:col-span-2">
                    <FieldLabel label="Deskripsi Status Operasional">
                      <textarea
                        rows={3}
                        value={stsDesc}
                        onChange={(e) => setStsDesc(e.target.value)}
                        placeholder="Penjelasan kapan status operasional ini digunakan..."
                        className={INPUT_CLS}
                      />
                    </FieldLabel>
                  </div>
                </div>
                <FormFooter
                  isEdit={Boolean(formModal.editing)}
                  onCancel={() => setFormModal(null)}
                />
              </form>
            )}

            {formModal.type === 'condition' && (
              <form onSubmit={handleConditionSubmit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Kode Kondisi Fisik" required>
                    <input
                      type="text"
                      value={cndCode}
                      onChange={(e) => setCndCode(e.target.value)}
                      placeholder="Contoh: BAIK, RUSAK_RINGAN, RUSAK_BERAT"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Nama Kondisi Fisik" required>
                    <input
                      type="text"
                      value={cndName}
                      onChange={(e) => setCndName(e.target.value)}
                      placeholder="Contoh: Baik / Layak Pakai"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Urutan Tampil">
                    <input
                      type="number"
                      min={1}
                      value={cndSortOrder}
                      onChange={(e) => setCndSortOrder(e.target.value)}
                      className={INPUT_CLS}
                    />
                  </FieldLabel>

                  <FieldLabel label="Status">
                    <select
                      value={cndIsActive}
                      onChange={(e) => setCndIsActive(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="True">Aktif</option>
                      <option value="False">Nonaktif</option>
                    </select>
                  </FieldLabel>

                  <div className="sm:col-span-2">
                    <FieldLabel label="Deskripsi Kondisi Fisik">
                      <textarea
                        rows={3}
                        value={cndDesc}
                        onChange={(e) => setCndDesc(e.target.value)}
                        placeholder="Penjelasan kriteria penilaian kondisi fisik aset..."
                        className={INPUT_CLS}
                      />
                    </FieldLabel>
                  </div>
                </div>
                <FormFooter
                  isEdit={Boolean(formModal.editing)}
                  onCancel={() => setFormModal(null)}
                />
              </form>
            )}

            {formModal.type === 'employee' && (
              <form onSubmit={handleEmployeeSubmit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Kode / NIK Karyawan" required>
                    <input
                      type="text"
                      value={empCode}
                      onChange={(e) => setEmpCode(e.target.value)}
                      placeholder="Contoh: EMP-001"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Nama Lengkap Karyawan" required>
                    <input
                      type="text"
                      value={empName}
                      onChange={(e) => setEmpName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className={INPUT_CLS}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Departemen">
                    <select
                      value={empDeptId}
                      onChange={(e) => setEmpDeptId(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="">-- Pilih Departemen --</option>
                      {db.DEPARTMENTS.map((d) => (
                        <option key={d.DEPARTMENT_ID} value={d.DEPARTMENT_ID}>
                          {d.DEPARTMENT_CODE} — {d.DEPARTMENT_NAME}
                        </option>
                      ))}
                    </select>
                  </FieldLabel>

                  <FieldLabel label="Jabatan / Posisi">
                    <input
                      type="text"
                      value={empPosition}
                      onChange={(e) => setEmpPosition(e.target.value)}
                      placeholder="Contoh: Supervisor Gudang"
                      className={INPUT_CLS}
                    />
                  </FieldLabel>

                  <FieldLabel label="Status Kepegawaian">
                    <select
                      value={empStatus}
                      onChange={(e) => setEmpStatus(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {EMPLOYMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </FieldLabel>

                  <FieldLabel label="Status Aktif">
                    <select
                      value={empIsActive}
                      onChange={(e) => setEmpIsActive(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="True">Aktif</option>
                      <option value="False">Nonaktif</option>
                    </select>
                  </FieldLabel>
                </div>
                <FormFooter
                  isEdit={Boolean(formModal.editing)}
                  onCancel={() => setFormModal(null)}
                />
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1D4ED8]';

const FieldLabel: React.FC<{
  label: string;
  required?: boolean;
  children: React.ReactNode;
}> = ({ label, required, children }) => (
  <label className="block space-y-1">
    <span className="block text-xs font-medium text-slate-700">
      {label}
      {required && <span className="text-red-600 ml-0.5">*</span>}
    </span>
    {children}
  </label>
);

const RowActions: React.FC<{
  canManage: boolean;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}> = ({ canManage, onView, onEdit, onDelete }) => (
  <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
    <button
      type="button"
      onClick={onView}
      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors cursor-pointer"
      title="Lihat Detail"
    >
      <Eye className="h-3.5 w-3.5" />
      <span>Lihat</span>
    </button>
    {canManage && (
      <>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 border border-blue-200 hover:bg-blue-100 rounded transition-colors cursor-pointer"
          title="Edit Data"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 bg-red-50/70 border border-red-200 hover:bg-red-100 rounded transition-colors cursor-pointer"
          title="Hapus Data"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Hapus</span>
        </button>
      </>
    )}
  </div>
);

const DetailGrid: React.FC<{
  rows: Array<{ label: string; value: string; mono?: boolean; full?: boolean }>;
}> = ({ rows }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    {rows.map((row) => (
      <div
        key={row.label}
        className={`bg-slate-50 border border-slate-200/80 rounded-md px-3.5 py-2.5 ${
          row.full ? 'sm:col-span-2' : ''
        }`}
      >
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          {row.label}
        </div>
        <div
          className={`text-sm text-slate-900 mt-0.5 break-words ${
            row.mono ? 'font-mono text-xs' : 'font-medium'
          }`}
        >
          {row.value || '-'}
        </div>
      </div>
    ))}
  </div>
);

const AuditFooter: React.FC<{
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}> = ({ createdAt, createdBy, updatedAt, updatedBy }) => (
  <div className="border-t border-slate-200 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-500">
    <div>
      Dibuat: <span className="font-mono text-slate-700">{createdAt || '-'}</span>
      {createdBy ? ` (${createdBy})` : ''}
    </div>
    <div>
      Diperbarui: <span className="font-mono text-slate-700">{updatedAt || '-'}</span>
      {updatedBy ? ` (${updatedBy})` : ''}
    </div>
  </div>
);

const FormFooter: React.FC<{
  isEdit: boolean;
  onCancel: () => void;
}> = ({ isEdit, onCancel }) => (
  <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
    <button
      type="button"
      onClick={onCancel}
      className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
    >
      Batal
    </button>
    <button
      type="submit"
      className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-blue-800 rounded-md cursor-pointer"
    >
      {isEdit ? 'Simpan Perubahan' : 'Simpan Data'}
    </button>
  </div>
);
