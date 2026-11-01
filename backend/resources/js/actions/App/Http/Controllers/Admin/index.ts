import DashboardController from './DashboardController'
import MenuController from './MenuController'
import TableController from './TableController'
import StaffController from './StaffController'
import ReportController from './ReportController'
import SettingController from './SettingController'

const Admin = {
    DashboardController: Object.assign(DashboardController, DashboardController),
    MenuController: Object.assign(MenuController, MenuController),
    TableController: Object.assign(TableController, TableController),
    StaffController: Object.assign(StaffController, StaffController),
    ReportController: Object.assign(ReportController, ReportController),
    SettingController: Object.assign(SettingController, SettingController),
}

export default Admin