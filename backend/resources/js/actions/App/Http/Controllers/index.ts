import Client from './Client'
import Kitchen from './Kitchen'
import Admin from './Admin'
import Cashier from './Cashier'
import Api from './Api'
import SuperAdmin from './SuperAdmin'
import Settings from './Settings'

const Controllers = {
    Client: Object.assign(Client, Client),
    Kitchen: Object.assign(Kitchen, Kitchen),
    Admin: Object.assign(Admin, Admin),
    Cashier: Object.assign(Cashier, Cashier),
    Api: Object.assign(Api, Api),
    SuperAdmin: Object.assign(SuperAdmin, SuperAdmin),
    Settings: Object.assign(Settings, Settings),
}

export default Controllers