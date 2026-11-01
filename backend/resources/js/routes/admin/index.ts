import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import categories from './categories'
import dishes from './dishes'
import tables22317b from './tables'
import staffC58c8e from './staff'
import settings69f00b from './settings'
/**
* @see \App\Http\Controllers\Admin\DashboardController::dashboard
* @see app/Http/Controllers/Admin/DashboardController.php:17
* @route '/admin'
*/
export const dashboard = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dashboard.url(options),
    method: 'get',
})

dashboard.definition = {
    methods: ["get","head"],
    url: '/admin',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\DashboardController::dashboard
* @see app/Http/Controllers/Admin/DashboardController.php:17
* @route '/admin'
*/
dashboard.url = (options?: RouteQueryOptions) => {
    return dashboard.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\DashboardController::dashboard
* @see app/Http/Controllers/Admin/DashboardController.php:17
* @route '/admin'
*/
dashboard.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\DashboardController::dashboard
* @see app/Http/Controllers/Admin/DashboardController.php:17
* @route '/admin'
*/
dashboard.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: dashboard.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\DashboardController::dashboard
* @see app/Http/Controllers/Admin/DashboardController.php:17
* @route '/admin'
*/
const dashboardForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\DashboardController::dashboard
* @see app/Http/Controllers/Admin/DashboardController.php:17
* @route '/admin'
*/
dashboardForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\DashboardController::dashboard
* @see app/Http/Controllers/Admin/DashboardController.php:17
* @route '/admin'
*/
dashboardForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

dashboard.form = dashboardForm

/**
* @see \App\Http\Controllers\Admin\MenuController::menu
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
export const menu = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: menu.url(options),
    method: 'get',
})

menu.definition = {
    methods: ["get","head"],
    url: '/admin/menu',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::menu
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
menu.url = (options?: RouteQueryOptions) => {
    return menu.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::menu
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
menu.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: menu.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::menu
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
menu.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: menu.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::menu
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
const menuForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: menu.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::menu
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
menuForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: menu.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::menu
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
menuForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: menu.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

menu.form = menuForm

/**
* @see \App\Http\Controllers\Admin\TableController::tables
* @see app/Http/Controllers/Admin/TableController.php:18
* @route '/admin/tables'
*/
export const tables = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: tables.url(options),
    method: 'get',
})

tables.definition = {
    methods: ["get","head"],
    url: '/admin/tables',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\TableController::tables
* @see app/Http/Controllers/Admin/TableController.php:18
* @route '/admin/tables'
*/
tables.url = (options?: RouteQueryOptions) => {
    return tables.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\TableController::tables
* @see app/Http/Controllers/Admin/TableController.php:18
* @route '/admin/tables'
*/
tables.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: tables.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::tables
* @see app/Http/Controllers/Admin/TableController.php:18
* @route '/admin/tables'
*/
tables.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: tables.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\TableController::tables
* @see app/Http/Controllers/Admin/TableController.php:18
* @route '/admin/tables'
*/
const tablesForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: tables.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::tables
* @see app/Http/Controllers/Admin/TableController.php:18
* @route '/admin/tables'
*/
tablesForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: tables.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::tables
* @see app/Http/Controllers/Admin/TableController.php:18
* @route '/admin/tables'
*/
tablesForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: tables.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

tables.form = tablesForm

/**
* @see \App\Http\Controllers\Admin\StaffController::staff
* @see app/Http/Controllers/Admin/StaffController.php:13
* @route '/admin/staff'
*/
export const staff = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: staff.url(options),
    method: 'get',
})

staff.definition = {
    methods: ["get","head"],
    url: '/admin/staff',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\StaffController::staff
* @see app/Http/Controllers/Admin/StaffController.php:13
* @route '/admin/staff'
*/
staff.url = (options?: RouteQueryOptions) => {
    return staff.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\StaffController::staff
* @see app/Http/Controllers/Admin/StaffController.php:13
* @route '/admin/staff'
*/
staff.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: staff.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\StaffController::staff
* @see app/Http/Controllers/Admin/StaffController.php:13
* @route '/admin/staff'
*/
staff.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: staff.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\StaffController::staff
* @see app/Http/Controllers/Admin/StaffController.php:13
* @route '/admin/staff'
*/
const staffForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: staff.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\StaffController::staff
* @see app/Http/Controllers/Admin/StaffController.php:13
* @route '/admin/staff'
*/
staffForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: staff.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\StaffController::staff
* @see app/Http/Controllers/Admin/StaffController.php:13
* @route '/admin/staff'
*/
staffForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: staff.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

staff.form = staffForm

/**
* @see \App\Http\Controllers\Admin\ReportController::reports
* @see app/Http/Controllers/Admin/ReportController.php:14
* @route '/admin/reports'
*/
export const reports = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: reports.url(options),
    method: 'get',
})

reports.definition = {
    methods: ["get","head"],
    url: '/admin/reports',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\ReportController::reports
* @see app/Http/Controllers/Admin/ReportController.php:14
* @route '/admin/reports'
*/
reports.url = (options?: RouteQueryOptions) => {
    return reports.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\ReportController::reports
* @see app/Http/Controllers/Admin/ReportController.php:14
* @route '/admin/reports'
*/
reports.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: reports.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\ReportController::reports
* @see app/Http/Controllers/Admin/ReportController.php:14
* @route '/admin/reports'
*/
reports.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: reports.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\ReportController::reports
* @see app/Http/Controllers/Admin/ReportController.php:14
* @route '/admin/reports'
*/
const reportsForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: reports.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\ReportController::reports
* @see app/Http/Controllers/Admin/ReportController.php:14
* @route '/admin/reports'
*/
reportsForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: reports.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\ReportController::reports
* @see app/Http/Controllers/Admin/ReportController.php:14
* @route '/admin/reports'
*/
reportsForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: reports.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

reports.form = reportsForm

/**
* @see \App\Http\Controllers\Admin\SettingController::settings
* @see app/Http/Controllers/Admin/SettingController.php:12
* @route '/admin/settings'
*/
export const settings = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: settings.url(options),
    method: 'get',
})

settings.definition = {
    methods: ["get","head"],
    url: '/admin/settings',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\SettingController::settings
* @see app/Http/Controllers/Admin/SettingController.php:12
* @route '/admin/settings'
*/
settings.url = (options?: RouteQueryOptions) => {
    return settings.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\SettingController::settings
* @see app/Http/Controllers/Admin/SettingController.php:12
* @route '/admin/settings'
*/
settings.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: settings.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\SettingController::settings
* @see app/Http/Controllers/Admin/SettingController.php:12
* @route '/admin/settings'
*/
settings.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: settings.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\SettingController::settings
* @see app/Http/Controllers/Admin/SettingController.php:12
* @route '/admin/settings'
*/
const settingsForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: settings.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\SettingController::settings
* @see app/Http/Controllers/Admin/SettingController.php:12
* @route '/admin/settings'
*/
settingsForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: settings.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\SettingController::settings
* @see app/Http/Controllers/Admin/SettingController.php:12
* @route '/admin/settings'
*/
settingsForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: settings.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

settings.form = settingsForm

const admin = {
    dashboard: Object.assign(dashboard, dashboard),
    menu: Object.assign(menu, menu),
    categories: Object.assign(categories, categories),
    dishes: Object.assign(dishes, dishes),
    tables: Object.assign(tables, tables22317b),
    staff: Object.assign(staff, staffC58c8e),
    reports: Object.assign(reports, reports),
    settings: Object.assign(settings, settings69f00b),
}

export default admin