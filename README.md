# NestJS gRPC Microservice với MongoDB

Microservice NestJS sử dụng gRPC để giao tiếp và MongoDB làm database.

## Yêu cầu

- Node.js >= 18
- MongoDB >= 5.0
- npm hoặc yarn

## Cài đặt

```bash
# Cài đặt dependencies
npm install

# Copy file .env
cp .env.example .env
```

## Cấu hình

Chỉnh sửa file `.env` với các thông tin phù hợp:

```env
MONGODB_URI=mongodb://localhost:27017/demo-grpc
GRPC_URL=0.0.0.0:5000
```

## Chạy ứng dụng

### 1. Khởi động MongoDB

```bash
# Tự động khởi động MongoDB
./start-mongodb.sh

# Hoặc sử dụng Docker
docker-compose up -d mongodb
```

### 2. Khởi động Kafka (cho giao tiếp bất đồng bộ)

```bash
# Tự động khởi động Kafka
./start-kafka.sh

# Hoặc sử dụng Docker Compose
docker-compose up -d zookeeper kafka
```

### 3. Khởi động Services

#### Khởi động tất cả services (Development)

```bash
npm run start:all
```

Hoặc khởi động từng service riêng:

```bash
# User Service
npm run start:user

# Product Service
npm run start:product

# Cart Service
npm run start:cart

# Order Service
npm run start:order
```

#### Khởi động Production

```bash
# Build project
npm run build

# Khởi động tất cả services
npm run start:all:prod
```

### 4. Kiểm tra server

```bash
# Kiểm tra server có đang chạy không
npm run check:server
```

## Services

Hệ thống bao gồm 4 microservices:

### 1. User Service
- **gRPC Port**: 5001
- **REST Port**: 3001
- **Database**: `user-service`
- **Proto**: `proto/user.proto`

### 2. Product Service
- **gRPC Port**: 5002
- **REST Port**: 3002
- **Database**: `product-service`
- **Proto**: `proto/product.proto`

### 3. Cart Service
- **gRPC Port**: 5003
- **REST Port**: 3003
- **Database**: `cart-service`
- **Proto**: `proto/cart.proto`

### 4. Order Service
- **gRPC Port**: 5004
- **REST Port**: 3004
- **Database**: `order-service`
- **Proto**: `proto/order.proto`

## Proto Files

Proto files được định nghĩa trong thư mục `proto/`:

- `user.proto`: User Service với các RPC methods
- `product.proto`: Product Service với các RPC methods
- `cart.proto`: Cart Service với các RPC methods
- `order.proto`: Order Service với các RPC methods

## Cấu trúc dự án

```
src/
├── main.ts                 # Entry point với gRPC transport
├── app.module.ts          # Root module
└── user/
    ├── user.module.ts     # User module
    ├── user.controller.ts # gRPC controller
    ├── user.service.ts    # Business logic
    ├── schemas/
    │   └── user.schema.ts # MongoDB schema
    └── dto/
        ├── create-user.dto.ts
        └── update-user.dto.ts
proto/
└── user.proto             # gRPC service definition
```

## Testing

### Test Scripts

```bash
# Test User Service
npm run test:grpc

# Test Product Service
npm run test:product

# Test giao tiếp giữa services
npm run test:communication

# Test Kafka events
npm run test:kafka
```

# Test đơn giản (connection check)
npm run test:grpc:simple
```

**Lưu ý:** Đảm bảo server đã khởi động trước khi chạy test:
```bash
npm run start:prod
# Đợi thấy log: "gRPC Microservice is listening"
```

### Testing với gRPC Client Tools

Bạn có thể sử dụng các công cụ như:
- [grpcurl](https://github.com/fullstorydev/grpcurl)
- [BloomRPC](https://github.com/uw-labs/bloomrpc)
- [Postman](https://www.postman.com/) (hỗ trợ gRPC)

### Ví dụ với grpcurl

```bash
# List services
grpcurl -plaintext localhost:5000 list

# Create user
grpcurl -plaintext -d '{"name": "John Doe", "email": "john@example.com", "age": 30}' \
  localhost:5000 user.UserService/CreateUser

# Get user
grpcurl -plaintext -d '{"id": "USER_ID"}' \
  localhost:5000 user.UserService/GetUser

# Get all users
grpcurl -plaintext -d '{"page": 1, "limit": 10}' \
  localhost:5000 user.UserService/GetAllUsers
```

## Kafka Integration

Hệ thống sử dụng Kafka để giao tiếp bất đồng bộ giữa các services. Xem [KAFKA_INTEGRATION.md](./KAFKA_INTEGRATION.md) để biết chi tiết.

**Events:**
- `user.created`, `user.updated`, `user.deleted` - Từ User Service
- `product.created`, `product.updated`, `product.deleted` - Từ Product Service
- `cart.created`, `cart.updated`, `cart.deleted` - Từ Cart Service
- `order.created`, `order.updated`, `order.status.updated`, `order.deleted` - Từ Order Service

**Tài liệu Kafka:**
- [KAFKA_EMIT_VS_SEND.md](./KAFKA_EMIT_VS_SEND.md) - Sự khác biệt giữa emit và send
- [KAFKA_REQUEST_RESPONSE_FLOW.md](./KAFKA_REQUEST_RESPONSE_FLOW.md) - Luồng request-response
- [KAFKA_MULTI_SERVICE_PATTERNS.md](./KAFKA_MULTI_SERVICE_PATTERNS.md) - Patterns truy cập nhiều services
- [KAFKA_DEAD_LETTER_QUEUE.md](./KAFKA_DEAD_LETTER_QUEUE.md) - Dead Letter Queue
- [DLQ_IMPLEMENTATION.md](./DLQ_IMPLEMENTATION.md) - Implementation DLQ
- [DLQ_API_USAGE.md](./DLQ_API_USAGE.md) - API để quản lý DLQ
- [KAFKA_ESSENTIAL_CONCEPTS.md](./KAFKA_ESSENTIAL_CONCEPTS.md) - Các concepts quan trọng
- [KAFKA_CONFIGURATION_GUIDE.md](./KAFKA_CONFIGURATION_GUIDE.md) - Hướng dẫn cấu hình

## Troubleshooting

Nếu gặp lỗi, xem file [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) để biết cách khắc phục.

**Lỗi thường gặp:**
- `ECONNREFUSED`: Server chưa chạy → `npm run start:prod`
- `Duplicate key error`: Email đã tồn tại → Xóa data hoặc dùng email unique
- `MongoDB connection failed`: MongoDB chưa chạy → `./start-mongodb.sh`

## License

MIT

