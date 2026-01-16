# REST API Guide

## Tổng quan

Cả User Service và Product Service đều hỗ trợ cả **REST API** và **gRPC**:

- **User Service**: 
  - REST: `http://localhost:3001`
  - gRPC: `localhost:5001`

- **Product Service**: 
  - REST: `http://localhost:3002`
  - gRPC: `localhost:5002`

## User Service REST API

### Base URL
```
http://localhost:3001/api/users
```

### Endpoints

#### 1. Create User
```http
POST /api/users
Content-Type: application/json

{
  "name": "Nguyễn Văn A",
  "email": "nguyenvana@example.com",
  "age": 25
}
```

**Response:**
```json
{
  "id": "6969b86fd90dd1b9c6f55f13",
  "name": "Nguyễn Văn A",
  "email": "nguyenvana@example.com",
  "age": 25,
  "createdAt": "2026-01-16T04:02:55.548Z",
  "updatedAt": "2026-01-16T04:02:55.548Z"
}
```

#### 2. Get All Users
```http
GET /api/users?page=1&limit=10
```

**Response:**
```json
{
  "users": [...],
  "total": 10,
  "page": 1,
  "limit": 10
}
```

#### 3. Get User by ID
```http
GET /api/users/:id
```

#### 4. Update User
```http
PUT /api/users/:id
Content-Type: application/json

{
  "name": "Nguyễn Văn B",
  "age": 30
}
```

#### 5. Delete User
```http
DELETE /api/users/:id
```

#### 6. Get User with Products
```http
GET /api/users/:id/products
```

**Response:**
```json
{
  "user": {...},
  "products": [...],
  "totalProducts": 5
}
```

## Product Service REST API

### Base URL
```
http://localhost:3002/api/products
```

### Endpoints

#### 1. Create Product
```http
POST /api/products
Content-Type: application/json

{
  "name": "Laptop Dell XPS 15",
  "description": "Laptop cao cấp",
  "price": 25000000,
  "stock": 50,
  "category": "Electronics"
}
```

#### 2. Get All Products
```http
GET /api/products?page=1&limit=10&category=Electronics
```

#### 3. Get Product by ID
```http
GET /api/products/:id
```

#### 4. Update Product
```http
PUT /api/products/:id
Content-Type: application/json

{
  "name": "Laptop Dell XPS 15 (Updated)",
  "price": 24000000
}
```

#### 5. Delete Product
```http
DELETE /api/products/:id
```

#### 6. Get Product with Users
```http
GET /api/products/:id/users
```

**Response:**
```json
{
  "product": {...},
  "users": [...],
  "totalUsers": 10
}
```

## Testing

### Sử dụng cURL

```bash
# Create User
curl -X POST http://localhost:3001/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","age":25}'

# Get All Users
curl http://localhost:3001/api/users?page=1&limit=10

# Create Product
curl -X POST http://localhost:3002/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"iPhone 15","description":"Smartphone","price":30000000,"stock":100,"category":"Electronics"}'
```

### Sử dụng Test Script

```bash
# Test REST API
npm run test:rest
```

## So sánh REST vs gRPC

| Đặc điểm | REST API | gRPC |
|----------|----------|------|
| **Protocol** | HTTP/1.1 | HTTP/2 |
| **Format** | JSON | Protobuf (binary) |
| **Port** | 3001 (User), 3002 (Product) | 5001 (User), 5002 (Product) |
| **Browser Support** | ✅ Tốt | ❌ Cần gRPC-Web |
| **Performance** | Chậm hơn | Nhanh hơn |
| **Type Safety** | Runtime | Compile-time |
| **Human Readable** | ✅ JSON dễ đọc | ❌ Binary |

## Khi nào dùng REST vs gRPC

### Dùng REST khi:
- ✅ Frontend web applications
- ✅ Public APIs
- ✅ Mobile apps
- ✅ Cần human-readable format
- ✅ Simple CRUD operations

### Dùng gRPC khi:
- ✅ Microservices communication
- ✅ High-performance requirements
- ✅ Internal services
- ✅ Streaming data
- ✅ Type-safe contracts

## Hybrid Architecture

Cả 2 services hỗ trợ cả REST và gRPC cùng lúc:

```
User Service:
├── REST API (Port 3001)
│   └── /api/users/*
└── gRPC (Port 5001)
    └── UserService.*

Product Service:
├── REST API (Port 3002)
│   └── /api/products/*
└── gRPC (Port 5002)
    └── ProductService.*
```

## CORS

CORS đã được enable cho REST API, cho phép:
- Cross-origin requests
- Frontend applications từ domain khác

## Error Handling

REST API trả về lỗi theo chuẩn HTTP:

```json
{
  "statusCode": 404,
  "message": "User not found",
  "error": "Not Found"
}
```

## Best Practices

1. **Sử dụng REST cho public APIs**
2. **Sử dụng gRPC cho internal communication**
3. **Validate input với DTOs**
4. **Handle errors properly**
5. **Use pagination cho list endpoints**

