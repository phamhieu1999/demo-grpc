# Kafka Integration - Giao tiếp bất đồng bộ

## Tổng quan

Hệ thống sử dụng **Apache Kafka** để giao tiếp bất đồng bộ giữa User Service và Product Service:

- **User Service** publish events khi có thay đổi về users
- **Product Service** publish events khi có thay đổi về products
- Mỗi service consume events từ service kia

## Kiến trúc

```
┌─────────────────────────────────────────────────────────┐
│                    Kafka Broker                         │
│                  (localhost:9092)                      │
│  ┌──────────────┐          ┌──────────────┐            │
│  │ user.created │          │product.created│           │
│  │ user.updated │          │product.updated│           │
│  │ user.deleted │          │product.deleted│           │
│  └──────────────┘          └──────────────┘            │
└──────────────┬──────────────────┬───────────────────────┘
               │                  │
               │                  │
    ┌──────────▼──────────┐      ┌──────────▼──────────┐
    │   User Service      │      │  Product Service   │
    │  (Producer +        │      │  (Producer +       │
    │   Consumer)         │      │   Consumer)         │
    └─────────────────────┘      └─────────────────────┘
```

## Events

### User Service Events (Producer)

1. **user.created** - Khi tạo user mới
2. **user.updated** - Khi cập nhật user
3. **user.deleted** - Khi xóa user

### Product Service Events (Producer)

1. **product.created** - Khi tạo product mới
2. **product.updated** - Khi cập nhật product
3. **product.deleted** - Khi xóa product

## Implementation

### 1. Kafka Producer (User Service)

**File:** `services/user-service/kafka/kafka.producer.ts`

```typescript
@Injectable()
export class KafkaProducerService {
  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  async publishUserCreated(user: any) {
    this.kafkaClient.emit('user.created', {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      age: user.age,
      createdAt: user.createdAt?.toISOString(),
    });
  }
}
```

### 2. Kafka Consumer (Product Service)

**File:** `services/product-service/kafka/kafka.consumer.ts`

```typescript
@Controller()
export class KafkaConsumerService {
  @EventPattern('user.created')
  async handleUserCreated(@Payload() data: any) {
    console.log('👤 [Product Service] Received user.created event:', data);
    // Xử lý event: cập nhật cache, thống kê, etc.
  }
}
```

### 3. Integration trong Services

**User Service:**
```typescript
async create(createUserDto: CreateUserDto): Promise<User> {
  const createdUser = new this.userModel(createUserDto);
  const savedUser = await createdUser.save();
  // Publish event to Kafka
  await this.kafkaProducer.publishUserCreated(savedUser);
  return savedUser;
}
```

**Product Service:**
```typescript
async create(createProductDto: CreateProductDto): Promise<Product> {
  const createdProduct = new this.productModel(createProductDto);
  const savedProduct = await createdProduct.save();
  // Publish event to Kafka
  await this.kafkaProducer.publishProductCreated(savedProduct);
  return savedProduct;
}
```

## Cấu hình

### Environment Variables

```env
KAFKA_BROKER=localhost:9092
```

### Docker Compose

```yaml
services:
  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    ports:
      - "2181:2181"

  kafka:
    image: confluentinc/cp-kafka:7.5.0
    depends_on:
      - zookeeper
    ports:
      - "9092:9092"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
```

## Khởi động Kafka

### Cách 1: Sử dụng script

```bash
./start-kafka.sh
```

### Cách 2: Docker Compose

```bash
docker-compose up -d zookeeper kafka
```

### Cách 3: Kiểm tra Kafka

```bash
# Kiểm tra port
nc -z localhost 9092

# Xem logs
docker-compose logs kafka
```

## Luồng hoạt động

### Ví dụ: User được tạo

```
1. Client gọi CreateUser (REST/gRPC)
   ↓
2. UserService.create() - Lưu vào MongoDB
   ↓
3. KafkaProducerService.publishUserCreated()
   ↓
4. Event được gửi đến Kafka topic "user.created"
   ↓
5. Product Service consumer nhận event
   ↓
6. KafkaConsumerService.handleUserCreated()
   ↓
7. Xử lý event (cập nhật cache, thống kê, etc.)
```

## Lợi ích của Kafka

### 1. **Bất đồng bộ (Asynchronous)**
- Services không cần đợi response
- Tăng performance
- Giảm coupling

### 2. **Reliability**
- Events được lưu trong Kafka
- Có thể replay events
- Không mất dữ liệu

### 3. **Scalability**
- Có thể có nhiều consumers
- Load balancing tự động
- High throughput

### 4. **Decoupling**
- Services không cần biết về nhau
- Dễ dàng thêm services mới
- Dễ dàng thay đổi logic

## So sánh với gRPC

| Đặc điểm | gRPC | Kafka |
|----------|------|-------|
| **Communication** | Synchronous | Asynchronous |
| **Response** | Immediate | Event-driven |
| **Use Case** | Request-Response | Event Streaming |
| **Performance** | Low latency | High throughput |
| **Reliability** | Point-to-point | Persistent queue |

## Use Cases

### Khi dùng Kafka:
- ✅ Event-driven architecture
- ✅ Cần audit log
- ✅ Cần replay events
- ✅ Multiple consumers
- ✅ High throughput

### Khi dùng gRPC:
- ✅ Request-Response pattern
- ✅ Cần immediate response
- ✅ Low latency requirements
- ✅ Type-safe contracts

## Testing

### Kiểm tra Kafka topics

```bash
# Sử dụng kafka-console-consumer (nếu có)
docker exec -it demo-grpc-kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic user.created \
  --from-beginning
```

### Test flow

1. Khởi động Kafka: `./start-kafka.sh`
2. Khởi động services: `npm run start:all`
3. Tạo user: `POST /api/users`
4. Kiểm tra logs của Product Service để thấy event được nhận

## Monitoring

### Xem Kafka logs

```bash
docker-compose logs -f kafka
```

### Xem service logs

```bash
# User Service
tail -f user-service.log | grep -i kafka

# Product Service
tail -f product-service.log | grep -i kafka
```

## Best Practices

1. **Idempotency**: Đảm bảo consumers xử lý events một cách idempotent
2. **Error Handling**: Xử lý lỗi và retry logic
3. **Event Schema**: Định nghĩa rõ ràng event schema
4. **Partitioning**: Sử dụng partitioning cho scalability
5. **Monitoring**: Monitor Kafka lag và throughput

## Kết luận

Với Kafka integration:
- ✅ Services giao tiếp bất đồng bộ
- ✅ Event-driven architecture
- ✅ High reliability và scalability
- ✅ Decoupled services
- ✅ Có thể replay events

