import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { OrderService } from './order.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderStatusDto } from './dto/update-status.dto';

@Controller('api/orders')
export class OrderRestController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createOrderDto: CreateOrderDto) {
    const order = await this.orderService.create(createOrderDto);
    return this.mapOrderToResponse(order);
  }

  @Get()
  async findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('userId') userId?: string,
    @Query('status') status?: string,
  ) {
    const { orders, total, page: pageNum, limit: limitNum } =
      await this.orderService.findAll(parseInt(page), parseInt(limit), userId, status);
    return {
      orders: orders.map((order) => this.mapOrderToResponse(order)),
      total,
      page: pageNum,
      limit: limitNum,
    };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const order = await this.orderService.findOne(id);
    if (!order) {
      throw new Error('Order not found');
    }
    return this.mapOrderToResponse(order);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() updateOrderDto: UpdateOrderDto) {
    const order = await this.orderService.update(id, updateOrderDto);
    if (!order) {
      throw new Error('Order not found');
    }
    return this.mapOrderToResponse(order);
  }

  @Put(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() updateStatusDto: UpdateOrderStatusDto,
  ) {
    const order = await this.orderService.updateStatus(id, updateStatusDto);
    if (!order) {
      throw new Error('Order not found');
    }
    return this.mapOrderToResponse(order);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string) {
    const success = await this.orderService.remove(id);
    if (!success) {
      throw new Error('Order not found');
    }
    return {
      success: true,
      message: 'Order deleted successfully',
    };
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

