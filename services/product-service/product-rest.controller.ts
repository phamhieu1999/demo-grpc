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
import { ProductService } from './product.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UserClientService } from './clients/user.client';
import { UserKafkaClientService } from './kafka/user-kafka.client';
import { CartKafkaClientService } from './kafka/cart-kafka.client';
import { OrderKafkaClientService } from './kafka/order-kafka.client';

@Controller('api/products')
export class ProductRestController {
  constructor(
    private readonly productService: ProductService,
    private readonly userClient: UserClientService,
    private readonly userKafkaClient: UserKafkaClientService,
    private readonly cartKafkaClient: CartKafkaClientService,
    private readonly orderKafkaClient: OrderKafkaClientService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createProductDto: CreateProductDto) {
    const product = await this.productService.create(createProductDto);
    return this.mapProductToResponse(product);
  }

  @Get()
  async findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('category') category?: string,
  ) {
    const { products, total, page: pageNum, limit: limitNum } =
      await this.productService.findAll(
        parseInt(page),
        parseInt(limit),
        category,
      );
    return {
      products: products.map((product) => this.mapProductToResponse(product)),
      total,
      page: pageNum,
      limit: limitNum,
    };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const product = await this.productService.findOne(id);
    if (!product) {
      throw new Error('Product not found');
    }
    return this.mapProductToResponse(product);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    const product = await this.productService.update(id, updateProductDto);
    if (!product) {
      throw new Error('Product not found');
    }
    return this.mapProductToResponse(product);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string) {
    const success = await this.productService.remove(id);
    if (!success) {
      throw new Error('Product not found');
    }
    return {
      success: true,
      message: 'Product deleted successfully',
    };
  }

  @Get(':id/users')
  async getProductWithUsers(@Param('id') id: string) {
    const product = await this.productService.findOne(id);
    if (!product) {
      throw new Error('Product not found');
    }

    const users = await this.userClient.getAllUsers(1, 10);

    return {
      product: this.mapProductToResponse(product),
      users: users?.users || [],
      totalUsers: users?.total || 0,
    };
  }

  @Get(':id/users-kafka')
  async getProductWithUsersViaKafka(@Param('id') id: string) {
    const product = await this.productService.findOne(id);
    if (!product) {
      throw new Error('Product not found');
    }

    // Lấy users từ User Service qua Kafka (request-response)
    const usersResponse = await this.userKafkaClient.getAllUsers(1, 10);

    return {
      product: this.mapProductToResponse(product),
      users: usersResponse?.data?.users || [],
      totalUsers: usersResponse?.data?.total || 0,
      method: 'Kafka',
    };
  }

  @Get('users/:userId')
  async getUserByIdViaKafka(@Param('userId') userId: string) {
    // Lấy user từ User Service qua Kafka
    const userResponse = await this.userKafkaClient.getUserById(userId);

    if (!userResponse.success) {
      throw new Error(userResponse.message || 'User not found');
    }

    return {
      user: userResponse.data,
      method: 'Kafka',
    };
  }

  @Get('carts/:cartId')
  async getCartByIdViaKafka(@Param('cartId') cartId: string) {
    // Lấy cart từ Cart Service qua Kafka
    const cartResponse = await this.cartKafkaClient.getCartById(cartId);

    if (!cartResponse.success) {
      throw new Error(cartResponse.message || 'Cart not found');
    }

    return {
      cart: cartResponse.data,
      method: 'Kafka',
    };
  }

  @Get('carts')
  async getAllCartsViaKafka(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('userId') userId?: string,
  ) {
    // Lấy tất cả carts từ Cart Service qua Kafka
    const cartsResponse = await this.cartKafkaClient.getAllCarts(
      parseInt(page),
      parseInt(limit),
      userId,
    );

    if (!cartsResponse.success) {
      throw new Error(cartsResponse.message || 'Failed to get carts');
    }

    return {
      carts: cartsResponse.data.carts,
      total: cartsResponse.data.total,
      page: cartsResponse.data.page,
      limit: cartsResponse.data.limit,
      method: 'Kafka',
    };
  }

  @Get('orders/:orderId')
  async getOrderByIdViaKafka(@Param('orderId') orderId: string) {
    // Lấy order từ Order Service qua Kafka
    const orderResponse = await this.orderKafkaClient.getOrderById(orderId);

    if (!orderResponse.success) {
      throw new Error(orderResponse.message || 'Order not found');
    }

    return {
      order: orderResponse.data,
      method: 'Kafka',
    };
  }

  @Get('orders')
  async getAllOrdersViaKafka(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('userId') userId?: string,
    @Query('status') status?: string,
  ) {
    // Lấy tất cả orders từ Order Service qua Kafka
    const ordersResponse = await this.orderKafkaClient.getAllOrders(
      parseInt(page),
      parseInt(limit),
      userId,
      status,
    );

    if (!ordersResponse.success) {
      throw new Error(ordersResponse.message || 'Failed to get orders');
    }

    return {
      orders: ordersResponse.data.orders,
      total: ordersResponse.data.total,
      page: ordersResponse.data.page,
      limit: ordersResponse.data.limit,
      method: 'Kafka',
    };
  }

  @Get('aggregated-data')
  async getAggregatedDataViaKafka(
    @Query('userId') userId?: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
  ) {
    // Pattern 1: Parallel Requests - Gọi 3 services CÙNG LÚC
    const [usersResponse, cartsResponse, ordersResponse] = await Promise.all([
      this.userKafkaClient.getAllUsers(parseInt(page), parseInt(limit)),
      this.cartKafkaClient.getAllCarts(parseInt(page), parseInt(limit), userId),
      this.orderKafkaClient.getAllOrders(parseInt(page), parseInt(limit), userId),
    ]);

    return {
      users: usersResponse?.data?.users || [],
      totalUsers: usersResponse?.data?.total || 0,
      carts: cartsResponse?.data?.carts || [],
      totalCarts: cartsResponse?.data?.total || 0,
      orders: ordersResponse?.data?.orders || [],
      totalOrders: ordersResponse?.data?.total || 0,
      method: 'Kafka (Parallel)',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('dashboard/:userId')
  async getDashboardData(@Param('userId') userId: string) {
    // Pattern 2: Hybrid (Sequential + Parallel)
    // Step 1: Lấy user trước (sequential)
    const userResponse = await this.userKafkaClient.getUserById(userId);
    if (!userResponse.success) {
      throw new Error('User not found');
    }

    // Step 2: Parallel - Lấy carts và orders cùng lúc
    const [cartsResponse, ordersResponse] = await Promise.all([
      this.cartKafkaClient.getAllCarts(1, 10, userId),
      this.orderKafkaClient.getAllOrders(1, 10, userId),
    ]);

    // Tính toán statistics
    const totalCartValue =
      cartsResponse?.data?.carts?.reduce((sum, cart) => sum + (cart.total || 0), 0) || 0;
    const totalOrderValue =
      ordersResponse?.data?.orders?.reduce((sum, order) => sum + (order.total || 0), 0) || 0;

    return {
      user: userResponse.data,
      statistics: {
        totalCarts: cartsResponse?.data?.total || 0,
        totalOrders: ordersResponse?.data?.total || 0,
        totalCartValue,
        totalOrderValue,
        averageOrderValue:
          ordersResponse?.data?.orders?.length > 0
            ? totalOrderValue / ordersResponse?.data?.orders?.length
            : 0,
      },
      carts: cartsResponse?.data?.carts || [],
      orders: ordersResponse?.data?.orders || [],
      method: 'Kafka (Hybrid)',
    };
  }

  @Get('batch-users')
  async getBatchUsers(@Query('userIds') userIds: string) {
    // Pattern 3: Batch Requests - Gửi nhiều request cùng lúc
    if (!userIds) {
      throw new Error('userIds query parameter is required');
    }

    const userIdArray = userIds.split(',');
    const userPromises = userIdArray.map((userId) =>
      this.userKafkaClient.getUserById(userId.trim()),
    );

    const userResponses = await Promise.all(userPromises);

    return {
      users: userResponses.filter((res) => res.success).map((res) => res.data),
      failed: userResponses.filter((res) => !res.success).length,
      total: userIdArray.length,
      method: 'Kafka (Batch)',
    };
  }

  @Get('user-full-profile/:userId')
  async getUserFullProfile(@Param('userId') userId: string) {
    // Pattern 4: Sequential với dependency
    // Step 1: Lấy user
    const userResponse = await this.userKafkaClient.getUserById(userId);
    if (!userResponse.success) {
      throw new Error('User not found');
    }

    // Step 2: Lấy carts của user (cần userId)
    const cartsResponse = await this.cartKafkaClient.getAllCarts(1, 10, userId);

    // Step 3: Lấy orders của user (cần userId)
    const ordersResponse = await this.orderKafkaClient.getAllOrders(1, 10, userId);

    return {
      user: userResponse.data,
      carts: cartsResponse?.data?.carts || [],
      orders: ordersResponse?.data?.orders || [],
      method: 'Kafka (Sequential)',
    };
  }

  private mapProductToResponse(product: any) {
    return {
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      category: product.category,
      createdAt: product.createdAt?.toISOString() || new Date().toISOString(),
      updatedAt: product.updatedAt?.toISOString() || new Date().toISOString(),
    };
  }
}

