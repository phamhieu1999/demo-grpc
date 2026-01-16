# Giao tiếp giữa các Services qua gRPC

## Tổng quan

Hệ thống được thiết kế để các microservices có thể giao tiếp với nhau qua gRPC:

- **User Service** có thể gọi **Product Service** qua gRPC
- **Product Service** có thể gọi **User Service** qua gRPC

## Kiến trúc

```
┌─────────────────────────────────────────────────────────┐
│                    gRPC Server                          │
│                  (Port 5000)                            │
│  ┌──────────────┐          ┌──────────────┐            │
│  │ User Service │          │Product Service│           │
│  │  (gRPC)      │          │   (gRPC)     │            │
│  └──────┬───────┘          └──────┬───────┘            │
│         │                         │                     │
│         │  ProductClientService   │  UserClientService   │
│         │  (gRPC Client)          │  (gRPC Client)        │
│         │                         │                     │
└─────────┼─────────────────────────┼─────────────────────┘
          │                         │
          │                         │
┌─────────▼─────────┐    ┌──────────▼──────────┐
│  user-service DB  │    │ product-service DB  │
│  (MongoDB)        │    │ (MongoDB)           │
└───────────────────┘    └─────────────────────┘
```

## Implementation

### 1. ProductClientService (trong User Module)

**File:** `src/user/clients/product.client.ts`

```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { Client, ClientGrpc, Transport } from '@nestjs/microservices';
import { join } from 'path';

interface ProductService {
  GetProduct(data: { id: string }): Promise<any>;
  GetAllProducts(data: {
    page: number;
    limit: number;
    category?: string;
  }): Promise<any>;
}

@Injectable()
export class ProductClientService implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'product',
      protoPath: join(process.cwd(), 'proto/product.proto'),
      url: process.env.GRPC_URL || 'localhost:5000',
    },
  })
  private client: ClientGrpc;

  private productService: ProductService;

  onModuleInit() {
    this.productService =
      this.client.getService<ProductService>('ProductService');
  }

  async getProduct(id: string) {
    return await this.productService.GetProduct({ id });
  }

  async getAllProducts(page: number = 1, limit: number = 10, category?: string) {
    return await this.productService.GetAllProducts({ page, limit, category });
  }
}
```

**Cách hoạt động:**
1. `@Client` decorator tạo gRPC client connection
2. `onModuleInit()` hook được gọi khi module khởi tạo
3. `getService()` lấy service proxy từ proto definition
4. Các methods gọi service qua gRPC

### 2. UserClientService (trong Product Module)

**File:** `src/product/clients/user.client.ts`

Tương tự như ProductClientService nhưng gọi User Service.

### 3. Sử dụng trong Controllers

**UserController - Gọi Product Service:**

```typescript
@GrpcMethod('UserService', 'GetUserWithProducts')
async GetUserWithProducts(data: { id: string }) {
  // Lấy thông tin user từ database
  const user = await this.userService.findOne(data.id);
  if (!user) {
    throw new Error('User not found');
  }

  // Gọi Product service qua gRPC để lấy danh sách products
  const products = await this.productClient.getAllProducts(1, 10);

  return {
    user: this.mapUserToResponse(user),
    products: products?.products || [],
    totalProducts: products?.total || 0,
  };
}
```

**ProductController - Gọi User Service:**

```typescript
@GrpcMethod('ProductService', 'GetProductWithUsers')
async GetProductWithUsers(data: { id: string }) {
  // Lấy thông tin product từ database
  const product = await this.productService.findOne(data.id);
  if (!product) {
    throw new Error('Product not found');
  }

  // Gọi User service qua gRPC để lấy danh sách users
  const users = await this.userClient.getAllUsers(1, 10);

  return {
    product: this.mapProductToResponse(product),
    users: users?.users || [],
    totalUsers: users?.total || 0,
  };
}
```

## Module Configuration

### UserModule

```typescript
@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: User.name, schema: UserSchema }],
      'user',
    ),
  ],
  controllers: [UserController],
  providers: [UserService, ProductClientService], // ← Inject ProductClientService
})
export class UserModule {}
```

### ProductModule

```typescript
@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: Product.name, schema: ProductSchema }],
      'product',
    ),
  ],
  controllers: [ProductController],
  providers: [ProductService, UserClientService], // ← Inject UserClientService
})
export class ProductModule {}
```

## Proto Files

### user.proto - Thêm method mới

```protobuf
service UserService {
  // ... existing methods
  rpc GetUserWithProducts (GetUserRequest) returns (GetUserWithProductsResponse);
}

message GetUserWithProductsResponse {
  UserResponse user = 1;
  repeated ProductInfo products = 2;
  int32 totalProducts = 3;
}
```

### product.proto - Thêm method mới

```protobuf
service ProductService {
  // ... existing methods
  rpc GetProductWithUsers (GetProductRequest) returns (GetProductWithUsersResponse);
}

message GetProductWithUsersResponse {
  ProductResponse product = 1;
  repeated UserInfo users = 2;
  int32 totalUsers = 3;
}
```

## Luồng hoạt động

### Ví dụ: User Service gọi Product Service

```
1. Client gọi GetUserWithProducts
   ↓
2. UserController nhận request
   ↓
3. UserService.findOne() - Lấy user từ user-service DB
   ↓
4. ProductClientService.getAllProducts() - Gọi Product Service qua gRPC
   ↓
5. ProductController.GetAllProducts() - Xử lý request
   ↓
6. ProductService.findAll() - Lấy products từ product-service DB
   ↓
7. Response trả về UserController
   ↓
8. Combine user + products và trả về client
```

## Testing

### Test script: `test-service-communication.ts`

```bash
npm run test:communication
```

**Kết quả:**
- ✅ User Service có thể gọi Product Service qua gRPC
- ✅ Product Service có thể gọi User Service qua gRPC
- ✅ Các services giao tiếp với nhau thành công!

## Lợi ích

### 1. **Service Independence**
- Mỗi service độc lập về database
- Có thể scale riêng biệt
- Không có tight coupling

### 2. **Type Safety**
- Proto files đảm bảo type safety
- Compile-time checking
- Auto-completion trong IDE

### 3. **Performance**
- Binary protocol (protobuf)
- HTTP/2 với multiplexing
- Low latency

### 4. **Flexibility**
- Dễ dàng thêm services mới
- Có thể deploy riêng biệt
- Versioning qua proto files

## Best Practices

1. **Error Handling**
   ```typescript
   try {
     const products = await this.productClient.getAllProducts(1, 10);
   } catch (error) {
     // Handle gRPC errors
     throw new Error('Failed to fetch products');
   }
   ```

2. **Timeout Configuration**
   - Có thể config timeout cho gRPC calls
   - Tránh blocking quá lâu

3. **Caching**
   - Cache responses từ other services nếu cần
   - Giảm số lượng gRPC calls

4. **Circuit Breaker**
   - Implement circuit breaker pattern
   - Tránh cascade failures

## Kết luận

Với kiến trúc này:
- ✅ Mỗi service có database riêng
- ✅ Services giao tiếp qua gRPC
- ✅ Type-safe communication
- ✅ High performance
- ✅ Easy to scale và maintain

