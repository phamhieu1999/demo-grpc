# Kiến trúc Microservice với Database Tách Biệt

## Tổng quan

Hệ thống được thiết kế theo kiến trúc microservice với **mỗi service có database riêng biệt**:

- **User Service** → `user-service` database
- **Product Service** → `product-service` database

## Cấu trúc Database

### User Service Database
- **Database Name**: `user-service`
- **Connection Name**: `user`
- **Collections**: `users`
- **MongoDB URI**: `USER_MONGODB_URI` (mặc định: `mongodb://localhost:27017/user-service`)

### Product Service Database
- **Database Name**: `product-service`
- **Connection Name**: `product`
- **Collections**: `products`
- **MongoDB URI**: `PRODUCT_MONGODB_URI` (mặc định: `mongodb://localhost:27017/product-service`)

## Cấu hình

### Environment Variables

```env
# User Service MongoDB Configuration
USER_MONGODB_URI=mongodb://localhost:27017/user-service

# Product Service MongoDB Configuration
PRODUCT_MONGODB_URI=mongodb://localhost:27017/product-service

# gRPC Configuration
GRPC_URL=0.0.0.0:5000
```

## Implementation

### 1. AppModule - Multiple Connections

```typescript
// src/app.module.ts
@Module({
  imports: [
    // User Service Database Connection
    MongooseModule.forRoot(
      process.env.USER_MONGODB_URI || 'mongodb://localhost:27017/user-service',
      {
        connectionName: 'user', // ← Tên connection riêng
      },
    ),
    // Product Service Database Connection
    MongooseModule.forRoot(
      process.env.PRODUCT_MONGODB_URI || 'mongodb://localhost:27017/product-service',
      {
        connectionName: 'product', // ← Tên connection riêng
      },
    ),
    UserModule,
    ProductModule,
  ],
})
```

### 2. UserModule - Sử dụng connection 'user'

```typescript
// src/user/user.module.ts
@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: User.name, schema: UserSchema }],
      'user', // ← Chỉ định connection name
    ),
  ],
  // ...
})
```

### 3. ProductModule - Sử dụng connection 'product'

```typescript
// src/product/product.module.ts
@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: Product.name, schema: ProductSchema }],
      'product', // ← Chỉ định connection name
    ),
  ],
  // ...
})
```

### 4. Service Injection với Connection Name

**UserService:**
```typescript
// src/user/user.service.ts
@Injectable()
export class UserService {
  constructor(
    @InjectModel(User.name, 'user') // ← Chỉ định connection 'user'
    private userModel: Model<UserDocument>,
  ) {}
}
```

**ProductService:**
```typescript
// src/product/product.service.ts
@Injectable()
export class ProductService {
  constructor(
    @InjectModel(Product.name, 'product') // ← Chỉ định connection 'product'
    private productModel: Model<ProductDocument>,
  ) {}
}
```

## Lợi ích của Database Tách Biệt

### 1. **Độc lập và Scalability**
- Mỗi service có thể scale database độc lập
- User service có thể dùng MongoDB cluster riêng
- Product service có thể dùng MongoDB cluster riêng

### 2. **Isolation**
- Lỗi ở một service không ảnh hưởng đến service khác
- Maintenance dễ dàng hơn
- Backup/restore riêng biệt

### 3. **Performance**
- Tối ưu index cho từng database
- Query performance tốt hơn (database nhỏ hơn)
- Có thể tối ưu schema riêng cho từng service

### 4. **Team Autonomy**
- Mỗi team có thể quản lý database của service mình
- Không cần phối hợp khi thay đổi schema
- Deploy độc lập

## Kiến trúc tổng quan

```
┌─────────────────────────────────────────────────────────┐
│                    gRPC Server                           │
│                  (Port 5000)                             │
└──────────────┬──────────────────┬───────────────────────┘
               │                  │
               │                  │
    ┌──────────▼──────────┐      ┌──────────▼──────────┐
    │   User Service       │      │  Product Service    │
    │   (gRPC)             │      │  (gRPC)             │
    └──────────┬──────────┘      └──────────┬──────────┘
               │                            │
               │                            │
    ┌──────────▼──────────┐      ┌──────────▼──────────┐
    │  user-service DB    │      │ product-service DB  │
    │  (MongoDB)          │      │ (MongoDB)           │
    │  - users           │      │ - products          │
    └─────────────────────┘      └─────────────────────┘
```

## Testing

### Test User Service
```bash
npm run test:grpc
```

### Test Product Service
```bash
npm run test:product
```

## Migration từ Single Database

Nếu bạn đang có dữ liệu trong database cũ (`demo-grpc`), có thể migrate:

### 1. Export dữ liệu User
```bash
mongoexport --db=demo-grpc --collection=users --out=users.json
```

### 2. Import vào user-service
```bash
mongoimport --db=user-service --collection=users --file=users.json
```

### 3. Export dữ liệu Product
```bash
mongoexport --db=demo-grpc --collection=products --out=products.json
```

### 4. Import vào product-service
```bash
mongoimport --db=product-service --collection=products --file=products.json
```

## Best Practices

1. **Mỗi service chỉ truy cập database của mình**
2. **Không có cross-database queries**
3. **Giao tiếp giữa services qua gRPC/API**
4. **Mỗi service có thể có schema version riêng**
5. **Monitoring và logging riêng cho từng database**

## Kết luận

Với kiến trúc này, mỗi microservice hoàn toàn độc lập về database, giúp:
- ✅ Dễ dàng scale từng service
- ✅ Tăng tính ổn định và reliability
- ✅ Tăng tốc độ phát triển (team autonomy)
- ✅ Dễ dàng maintain và debug

