import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { OrderService } from './order.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderStatusDto } from './dto/update-status.dto';

interface IOrderService {
  CreateOrder(data: CreateOrderDto): Promise<any>;
  GetOrder(data: { id: string }): Promise<any>;
  GetAllOrders(data: {
    page: number;
    limit: number;
    userId?: string;
    status?: string;
  }): Promise<any>;
  UpdateOrder(data: UpdateOrderDto & { id: string }): Promise<any>;
  DeleteOrder(data: { id: string }): Promise<any>;
  UpdateOrderStatus(data: UpdateOrderStatusDto & { id: string }): Promise<any>;
}

@Controller()
export class OrderController implements IOrderService {
  constructor(private readonly orderService: OrderService) {}

  @GrpcMethod('OrderService', 'CreateOrder')
  async CreateOrder(data: CreateOrderDto) {
    const order = await this.orderService.create(data);
    return this.mapOrderToResponse(order);
  }

  @GrpcMethod('OrderService', 'GetOrder')
  async GetOrder(data: { id: string }) {
    const order = await this.orderService.findOne(data.id);
    if (!order) {
      throw new Error('Order not found');
    }
    return this.mapOrderToResponse(order);
  }

  @GrpcMethod('OrderService', 'GetAllOrders')
  async GetAllOrders(data: {
    page: number;
    limit: number;
    userId?: string;
    status?: string;
  }) {
    const { orders, total, page, limit } = await this.orderService.findAll(
      data.page || 1,
      data.limit || 10,
      data.userId,
      data.status,
    );
    return {
      orders: orders.map((order) => this.mapOrderToResponse(order)),
      total,
      page,
      limit,
    };
  }

  @GrpcMethod('OrderService', 'UpdateOrder')
  async UpdateOrder(data: UpdateOrderDto & { id: string }) {
    const { id, ...updateData } = data;
    const order = await this.orderService.update(id, updateData);
    if (!order) {
      throw new Error('Order not found');
    }
    return this.mapOrderToResponse(order);
  }

  @GrpcMethod('OrderService', 'DeleteOrder')
  async DeleteOrder(data: { id: string }) {
    const success = await this.orderService.remove(data.id);
    if (!success) {
      throw new Error('Order not found');
    }
    return {
      success: true,
      message: 'Order deleted successfully',
    };
  }

  @GrpcMethod('OrderService', 'UpdateOrderStatus')
  async UpdateOrderStatus(data: UpdateOrderStatusDto & { id: string }) {
    const { id, ...statusData } = data;
    const order = await this.orderService.updateStatus(id, statusData);
    if (!order) {
      throw new Error('Order not found');
    }
    return this.mapOrderToResponse(order);
  }

  private mapOrderToResponse(order: any) {
    return {
      id: order._id.toString(),
      userId: order.userId,
      cartId: order.cartId,
      items: order.items || [],
      subtotal: order.subtotal || 0,
      shippingFee: order.shippingFee || 0,
      total: order.total || 0,
      status: order.status || 'pending',
      shippingAddress: order.shippingAddress,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt?.toISOString() || new Date().toISOString(),
      updatedAt: order.updatedAt?.toISOString() || new Date().toISOString(),
    };
  }
}

