import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { CartService } from './cart.service';
import { CreateCartDto } from './dto/create-cart.dto';
import { UpdateCartDto } from './dto/update-cart.dto';
import { AddItemToCartDto } from './dto/add-item.dto';

interface ICartService {
  CreateCart(data: CreateCartDto): Promise<any>;
  GetCart(data: { id: string }): Promise<any>;
  GetAllCarts(data: { page: number; limit: number; userId?: string }): Promise<any>;
  UpdateCart(data: UpdateCartDto & { id: string }): Promise<any>;
  DeleteCart(data: { id: string }): Promise<any>;
  AddItemToCart(data: AddItemToCartDto & { cartId: string }): Promise<any>;
  RemoveItemFromCart(data: { cartId: string; productId: string }): Promise<any>;
}

@Controller()
export class CartController implements ICartService {
  constructor(private readonly cartService: CartService) {}

  @GrpcMethod('CartService', 'CreateCart')
  async CreateCart(data: CreateCartDto) {
    const cart = await this.cartService.create(data);
    return this.mapCartToResponse(cart);
  }

  @GrpcMethod('CartService', 'GetCart')
  async GetCart(data: { id: string }) {
    const cart = await this.cartService.findOne(data.id);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  @GrpcMethod('CartService', 'GetAllCarts')
  async GetAllCarts(data: { page: number; limit: number; userId?: string }) {
    const { carts, total, page, limit } = await this.cartService.findAll(
      data.page || 1,
      data.limit || 10,
      data.userId,
    );
    return {
      carts: carts.map((cart) => this.mapCartToResponse(cart)),
      total,
      page,
      limit,
    };
  }

  @GrpcMethod('CartService', 'UpdateCart')
  async UpdateCart(data: UpdateCartDto & { id: string }) {
    const { id, ...updateData } = data;
    const cart = await this.cartService.update(id, updateData);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  @GrpcMethod('CartService', 'DeleteCart')
  async DeleteCart(data: { id: string }) {
    const success = await this.cartService.remove(data.id);
    if (!success) {
      throw new Error('Cart not found');
    }
    return {
      success: true,
      message: 'Cart deleted successfully',
    };
  }

  @GrpcMethod('CartService', 'AddItemToCart')
  async AddItemToCart(data: AddItemToCartDto & { cartId: string }) {
    const { cartId, ...itemData } = data;
    const cart = await this.cartService.addItem(cartId, itemData);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  @GrpcMethod('CartService', 'RemoveItemFromCart')
  async RemoveItemFromCart(data: { cartId: string; productId: string }) {
    const cart = await this.cartService.removeItem(data.cartId, data.productId);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  private mapCartToResponse(cart: any) {
    return {
      id: cart._id.toString(),
      userId: cart.userId,
      items: cart.items || [],
      total: cart.total || 0,
      createdAt: cart.createdAt?.toISOString() || new Date().toISOString(),
      updatedAt: cart.updatedAt?.toISOString() || new Date().toISOString(),
    };
  }
}

