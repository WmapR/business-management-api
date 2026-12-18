
from decimal import Decimal

from pydantic import BaseModel


class DashboardSummary(BaseModel):
    active_customers: int
    active_products: int
    active_users: int

    total_sales: Decimal

    confirmed_orders: int
    pending_orders: int
    cancelled_orders: int

    inventory_value: Decimal
    total_stock: int


class LowStockProduct(BaseModel):
    id: int
    name: str
    stock: int
    price: Decimal


class TopProduct(BaseModel):
    product_id: int
    name: str
    quantity_sold: int
    revenue: Decimal
