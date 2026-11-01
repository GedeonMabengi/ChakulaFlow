import MenuController from './MenuController'
import OrderController from './OrderController'

const Client = {
    MenuController: Object.assign(MenuController, MenuController),
    OrderController: Object.assign(OrderController, OrderController),
}

export default Client