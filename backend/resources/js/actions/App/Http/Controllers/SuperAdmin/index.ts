import LicenseController from './LicenseController'

const SuperAdmin = {
    LicenseController: Object.assign(LicenseController, LicenseController),
}

export default SuperAdmin