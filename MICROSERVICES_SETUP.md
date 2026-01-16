# Microservices Architecture Setup

## Tổng quan

Hệ thống đã được tách thành 2 microservices độc lập:

- **User Service** - Port 5001
- **Product Service** - Port 5002

Mỗi service có:
- Database riêng
- Port riêng
- Có thể deploy độc lập
- Giao tiếp với nhau qua gRPC

## Cấu trúc thư mục

```
demo-grpc/
├── services/
│   ├── user-service/
│   │   ├── main.ts          # Entry point cho User Service
│   │   └── app.module.ts    # App module cho User Service
│   └── product-service/
│       ├── main.ts          # Entry point cho Product Service
│       └── app.module.ts    # App module cho Product Service
├── src/
│   ├── user/                # User module (shared)
│   └── product/             # Product module (shared)
└── proto/
    ├── user.proto
    └── product.proto
```

## Cấu hình

### Environment Variables

```env
# User Service Configuration
USER_SERVICE_URL=0.0.0.0:5001
USER_MONGODB_URI=mongodb://localhost:27017/user-service

# Product Service Configuration
PRODUCT_SERVICE_URL=0.0.0.0:5002
PRODUCT_MONGODB_URI=mongodb://localhost:27017/product-service
```

## Chạy Services

### Cách 1: Chạy tất cả services cùng lúc

```bash
# Development
npm run start:all

# Production
npm run build
npm run start:all:prod
```

### Cách 2: Chạy từng service riêng

```bash
# User Service
npm run start:user          # Development
npm run start:user:prod      # Production

# Product Service
npm run start:product        # Development
npm run start:product:prod   # Production
```

### Cách 3: Sử dụng Docker Compose

```bash
docker-compose -f docker-compose.services.yml up -d
```

## Kiến trúc

```
┌─────────────────────────────────────────────────────────┐
│                    User Service                          │
│                  (Port 5001)                             │
│  ┌──────────────────────────────────────────────┐       │
│  │  UserController                              │       │
│  │  - CreateUser                                │       │
│  │  - GetUser                                   │       │
│  │  - GetUserWithProducts (gọi Product Service)│   │
│  └──────────────────────────────────────────────┘       │
│                        │                                 │
│                        │ gRPC (port 5002)               │
│                        ▼                                 │
└─────────────────────────────────────────────────────────┘
                        │
                        │
┌─────────────────────────────────────────────────────────┐
│                   Product Service                       │
│                  (Port 5002)                            │
│  ┌──────────────────────────────────────────────┐       │
│  │  ProductController                            │       │
│  │  - CreateProduct                              │       │
│  │  - GetProduct                                 │       │
│  │  - GetProductWithUsers (gọi User Service)     │       │
│  └──────────────────────────────────────────────┘       │
│                        │                                 │
│                        │ gRPC (port 5001)                │
│                        ▼                                 │
└─────────────────────────────────────────────────────────┘
```

## Service Communication

### User Service → Product Service

User Service sử dụng `ProductClientService` để gọi Product Service:

```typescript
// src/user/clients/product.client.ts
@Client({
  transport: Transport.GRPC,
  options: {
    package: 'product',
    protoPath: join(process.cwd(), 'proto/product.proto'),
    url: process.env.PRODUCT_SERVICE_URL || 'localhost:5002', // ← Port 5002
  },
})
```

### Product Service → User Service

Product Service sử dụng `UserClientService` để gọi User Service:

```typescript
// src/product/clients/user.client.ts
@Client({
  transport: Transport.GRPC,
  options: {
    package: 'user',
    protoPath: join(process.cwd(), 'proto/user.proto'),
    url: process.env.USER_SERVICE_URL || 'localhost:5001', // ← Port 5001
  },
})
```

## Testing

### Test từng service riêng

```bash
# Test User Service
npm run test:grpc

# Test Product Service
npm run test:product
```

### Test giao tiếp giữa services

```bash
# Đảm bảo cả 2 services đang chạy
npm run start:all

# Chạy test
npm run test:communication
```

## Deployment

### Development

```bash
# Terminal 1: User Service
npm run start:user

# Terminal 2: Product Service
npm run start:product
```

### Production

```bash
# Build
npm run build

# Chạy cả 2 services
npm run start:all:prod
```

### Docker

```bash
# Build và chạy tất cả services
docker-compose -f docker-compose.services.yml up -d

# Xem logs
docker-compose -f docker-compose.services.yml logs -f

# Dừng services
docker-compose -f docker-compose.services.yml down
```

## Lợi ích của kiến trúc này

1. **Độc lập hoàn toàn**
   - Mỗi service có thể deploy riêng
   - Scale từng service độc lập
   - Update không ảnh hưởng service khác

2. **Database riêng biệt**
   - User Service → user-service database
   - Product Service → product-service database
   - Không có shared database

3. **Technology Stack độc lập**
   - Có thể dùng version khác nhau
   - Có thể migrate từng service

4. **Team Autonomy**
   - Mỗi team quản lý service riêng
   - Deploy độc lập
   - Không cần phối hợp

## Monitoring

### Kiểm tra services

```bash
# Kiểm tra User Service
curl http://localhost:5001/health  # (nếu có health endpoint)

# Kiểm tra Product Service
curl http://localhost:5002/health  # (nếu có health endpoint)

# Sử dụng grpcurl
grpcurl -plaintext localhost:5001 list
grpcurl -plaintext localhost:5002 list
```

## Troubleshooting

### Service không kết nối được

1. Kiểm tra service có đang chạy:
   ```bash
   lsof -ti:5001  # User Service
   lsof -ti:5002  # Product Service
   ```

2. Kiểm tra environment variables:
   ```bash
   echo $USER_SERVICE_URL
   echo $PRODUCT_SERVICE_URL
   ```

3. Kiểm tra logs:
   ```bash
   # Nếu chạy với npm
   tail -f server.log
   
   # Nếu chạy với Docker
   docker-compose logs -f user-service
   docker-compose logs -f product-service
   ```

## Migration từ Monolith

Nếu bạn đang có monolith (chạy cả 2 services trên port 5000):

1. Dừng monolith service
2. Khởi động 2 services riêng:
   ```bash
   npm run start:all
   ```
3. Cập nhật clients để gọi đúng ports
4. Test lại tất cả functionality

## Kết luận

Với kiến trúc này:
- ✅ Mỗi service hoàn toàn độc lập
- ✅ Có thể scale riêng biệt
- ✅ Deploy độc lập
- ✅ Database riêng biệt
- ✅ Giao tiếp qua gRPC (type-safe, high performance)

