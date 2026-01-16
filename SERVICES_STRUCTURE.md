# Cấu trúc Services

## Tổng quan

Logic đã được di chuyển từ `src/user` và `src/product` vào các services riêng biệt:

- **User Service**: `services/user-service/`
- **Product Service**: `services/product-service/`

## Cấu trúc thư mục

```
demo-grpc/
├── services/
│   ├── user-service/
│   │   ├── main.ts                    # Entry point (REST + gRPC)
│   │   ├── app.module.ts              # App module
│   │   ├── user.module.ts             # User module
│   │   ├── user.controller.ts        # gRPC controller
│   │   ├── user-rest.controller.ts   # REST controller
│   │   ├── user.service.ts            # Business logic
│   │   ├── schemas/
│   │   │   └── user.schema.ts         # MongoDB schema
│   │   ├── dto/
│   │   │   ├── create-user.dto.ts
│   │   │   └── update-user.dto.ts
│   │   └── clients/
│   │       └── product.client.ts      # gRPC client để gọi Product Service
│   │
│   └── product-service/
│       ├── main.ts                    # Entry point (REST + gRPC)
│       ├── app.module.ts              # App module
│       ├── product.module.ts          # Product module
│       ├── product.controller.ts      # gRPC controller
│       ├── product-rest.controller.ts # REST controller
│       ├── product.service.ts         # Business logic
│       ├── schemas/
│       │   └── product.schema.ts      # MongoDB schema
│       ├── dto/
│       │   ├── create-product.dto.ts
│       │   └── update-product.dto.ts
│       └── clients/
│           └── user.client.ts         # gRPC client để gọi User Service
│
├── proto/
│   ├── user.proto
│   └── product.proto
│
└── src/                               # Chỉ còn shared code (nếu có)
```

## Lợi ích

1. **Độc lập hoàn toàn**: Mỗi service có toàn bộ logic riêng
2. **Dễ deploy**: Có thể deploy từng service riêng biệt
3. **Dễ maintain**: Code được tổ chức rõ ràng theo service
4. **Scalability**: Có thể scale từng service độc lập

## Chạy Services

```bash
# Chạy cả 2 services
npm run start:all

# Chạy từng service riêng
npm run start:user
npm run start:product
```

## Migration Notes

- ✅ Logic đã được di chuyển từ `src/user` → `services/user-service`
- ✅ Logic đã được di chuyển từ `src/product` → `services/product-service`
- ✅ `src/user` và `src/product` đã được xóa
- ✅ Imports đã được cập nhật trong `app.module.ts` của từng service

