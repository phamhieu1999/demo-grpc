# Tổng quan Kiến trúc Hệ thống

## Communication Patterns

Hệ thống sử dụng **3 patterns giao tiếp** giữa User và Product services:

### 1. **gRPC (Synchronous)**
- **Use Case**: Request-Response, cần immediate response
- **Ports**: 
  - User Service: 5001
  - Product Service: 5002
- **Example**: `GetUserWithProducts`, `GetProductWithUsers`

### 2. **REST API (Synchronous)**
- **Use Case**: Public APIs, web/mobile clients
- **Ports**:
  - User Service: 3001
  - Product Service: 3002
- **Example**: `POST /api/users`, `GET /api/products`

### 3. **Kafka (Asynchronous)**
- **Use Case**: Event-driven, decoupled communication
- **Broker**: localhost:9092
- **Events**:
  - `user.created`, `user.updated`, `user.deleted`
  - `product.created`, `product.updated`, `product.deleted`

## Kiến trúc tổng quan

```
┌─────────────────────────────────────────────────────────────┐
│                    Client Applications                       │
│  (Web, Mobile, API Gateway, etc.)                           │
└──────────────┬──────────────────┬──────────────────────────┘
               │                  │
               │ REST             │ REST
               │ (3001)           │ (3002)
               │                  │
    ┌──────────▼──────────┐      ┌──────────▼──────────┐
    │   User Service      │      │  Product Service   │
    │                     │      │                     │
    │  ┌────────────────┐ │      │  ┌────────────────┐ │
    │  │ REST API       │ │      │  │ REST API        │ │
    │  │ (Port 3001)    │ │      │  │ (Port 3002)    │ │
    │  └────────────────┘ │      │  └────────────────┘ │
    │                     │      │                     │
    │  ┌────────────────┐ │      │  ┌────────────────┐ │
    │  │ gRPC Server    │ │      │  │ gRPC Server    │ │
    │  │ (Port 5001)    │ │      │  │ (Port 5002)    │ │
    │  └────────────────┘ │      │  └────────────────┘ │
    │                     │      │                     │
    │  ┌────────────────┐ │      │  ┌────────────────┐ │
    │  │ Kafka Producer│ │      │  │ Kafka Producer │ │
    │  └────────┬───────┘ │      │  └────────┬───────┘ │
    │           │         │      │           │         │
    │  ┌────────▼───────┐ │      │  ┌────────▼───────┐ │
    │  │ Kafka Consumer │ │      │  │ Kafka Consumer │ │
    │  └────────────────┘ │      │  └────────────────┘ │
    │                     │      │                     │
    │  ┌────────────────┐ │      │  ┌────────────────┐ │
    │  │ MongoDB        │ │      │  │ MongoDB        │ │
    │  │ user-service   │ │      │  │ product-service│ │
    │  └────────────────┘ │      │  └────────────────┘ │
    └──────────┬──────────┘      └──────────┬──────────┘
               │                            │
               │ gRPC (5002)                │ gRPC (5001)
               │                            │
               └────────────┬────────────────┘
                            │
                            │
               ┌────────────▼────────────┐
               │      Kafka Broker       │
               │    (localhost:9092)     │
               │                         │
               │  Topics:                │
               │  - user.*               │
               │  - product.*            │
               └─────────────────────────┘
```

## So sánh Communication Patterns

| Pattern | Type | Use Case | Performance | Reliability |
|---------|------|----------|------------|-------------|
| **REST** | Sync | Public APIs, Web/Mobile | Medium | Medium |
| **gRPC** | Sync | Internal services, Type-safe | High | High |
| **Kafka** | Async | Events, Decoupling | Very High | Very High |

## Khi nào dùng gì?

### REST API
- ✅ Frontend web applications
- ✅ Mobile apps
- ✅ Public APIs
- ✅ Simple CRUD operations

### gRPC
- ✅ Microservices communication
- ✅ Need immediate response
- ✅ Type-safe contracts
- ✅ High performance requirements

### Kafka
- ✅ Event-driven architecture
- ✅ Decoupled services
- ✅ Need event replay
- ✅ Multiple consumers
- ✅ Audit logging

## Example Flows

### Flow 1: Create User (REST + Kafka)

```
1. Client → POST /api/users (REST)
2. User Service → Save to MongoDB
3. User Service → Publish "user.created" to Kafka
4. Product Service → Consume "user.created" event
5. Product Service → Update cache/stats
```

### Flow 2: Get User with Products (gRPC)

```
1. Client → GetUserWithProducts (gRPC)
2. User Service → Get user from MongoDB
3. User Service → Call Product Service via gRPC
4. Product Service → Return products
5. User Service → Combine and return
```

## Deployment

### Development
```bash
# Start infrastructure
docker-compose up -d mongodb zookeeper kafka

# Start services
npm run start:all
```

### Production
```bash
# Build
npm run build

# Start services
npm run start:all:prod
```

## Monitoring

### Check Services
```bash
# REST APIs
curl http://localhost:3001/api/users
curl http://localhost:3002/api/products

# gRPC
grpcurl -plaintext localhost:5001 list
grpcurl -plaintext localhost:5002 list

# Kafka
docker exec -it demo-grpc-kafka kafka-topics --list --bootstrap-server localhost:9092
```

## Kết luận

Hệ thống sử dụng **hybrid communication**:
- ✅ REST cho public APIs
- ✅ gRPC cho internal synchronous calls
- ✅ Kafka cho asynchronous event streaming

Mỗi pattern phục vụ mục đích riêng, tối ưu cho từng use case.

