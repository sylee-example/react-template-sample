import { ModuleRegistry } from 'ag-grid-community';
import { AllEnterpriseModule, LicenseManager } from 'ag-grid-enterprise';

ModuleRegistry.registerModules([AllEnterpriseModule]);

// key가 없으면 watermark가 표시되지만 개발은 가능
const licenseKey = import.meta.env.VITE_AG_GRID_LICENSE_KEY;
if (licenseKey) LicenseManager.setLicenseKey(licenseKey);
