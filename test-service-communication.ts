import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

const USER_PROTO_PATH = join(__dirname, './proto/user.proto');
const PRODUCT_PROTO_PATH = join(__dirname, './proto/product.proto');
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'localhost:5001';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'localhost:5002';

// Helper function để kiểm tra server
function checkServer(url: string, protoPath: string, serviceName: string): Promise<boolean> {
  return new Promise((resolve) => {
    const packageDef = protoLoader.loadSync(protoPath, {
      keepCase: true,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
    });
    const proto = grpc.loadPackageDefinition(packageDef) as any;
    const Service = serviceName === 'user' ? proto.user.UserService : proto.product.ProductService;
    const testClient = new Service(
      url,
      grpc.credentials.createInsecure(),
    );

    const deadline = new Date();
    deadline.setSeconds(deadline.getSeconds() + 3);

    testClient.waitForReady(deadline, (error) => {
      testClient.close();
      if (error) {
        resolve(false);
      } else {
        resolve(true);
      }
    });
  });
}

// Load proto files
const userPackageDefinition = protoLoader.loadSync(USER_PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const productPackageDefinition = protoLoader.loadSync(PRODUCT_PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const userProto = grpc.loadPackageDefinition(userPackageDefinition) as any;
const productProto = grpc.loadPackageDefinition(productPackageDefinition) as any;

const userService = userProto.user.UserService;
const productService = productProto.product.ProductService;

// Create gRPC clients
const userClient = new userService(
  USER_SERVICE_URL,
  grpc.credentials.createInsecure(),
);

const productClient = new productService(
  PRODUCT_SERVICE_URL,
  grpc.credentials.createInsecure(),
);

// Test functions
async function testUserWithProducts() {
  console.log('\n=== Test GetUserWithProducts (User Service gọi Product Service) ===');
  
  return new Promise((resolve, reject) => {
    // Tạo user trước
      // Sử dụng email unique để tránh duplicate key error
      const uniqueEmail = `test-${Date.now()}@example.com`;
      userClient.CreateUser(
      {
        name: 'Nguyễn Văn Test',
        email: uniqueEmail,
        age: 30,
      },
      (error: any, userResponse: any) => {
        if (error) {
          console.error('Error creating user:', error.message);
          reject(error);
          return;
        }

        console.log('✅ User created:', userResponse.id);

        // Gọi GetUserWithProducts - User service sẽ gọi Product service internally
        userClient.GetUserWithProducts(
          { id: userResponse.id },
          (error: any, response: any) => {
            if (error) {
              console.error('Error:', error.message);
              reject(error);
            } else {
              console.log('✅ Success:');
              console.log('  User:', JSON.stringify(response.user, null, 2));
              console.log('  Products count:', response.totalProducts);
              console.log('  Products:', JSON.stringify(response.products?.slice(0, 2), null, 2));
              resolve(response);
            }
          },
        );
      },
    );
  });
}

async function testProductWithUsers() {
  console.log('\n=== Test GetProductWithUsers (Product Service gọi User Service) ===');
  
  return new Promise((resolve, reject) => {
    // Tạo product trước
    productClient.CreateProduct(
      {
        name: 'iPhone 15 Pro',
        description: 'Smartphone cao cấp Apple',
        price: 30000000,
        stock: 100,
        category: 'Electronics',
      },
      (error: any, productResponse: any) => {
        if (error) {
          console.error('Error creating product:', error.message);
          reject(error);
          return;
        }

        console.log('✅ Product created:', productResponse.id);

        // Gọi GetProductWithUsers - Product service sẽ gọi User service internally
        productClient.GetProductWithUsers(
          { id: productResponse.id },
          (error: any, response: any) => {
            if (error) {
              console.error('Error:', error.message);
              reject(error);
            } else {
              console.log('✅ Success:');
              console.log('  Product:', JSON.stringify(response.product, null, 2));
              console.log('  Users count:', response.totalUsers);
              console.log('  Users:', JSON.stringify(response.users?.slice(0, 2), null, 2));
              resolve(response);
            }
          },
        );
      },
    );
  });
}

// Main test function
async function runTests() {
  console.log('🚀 Bắt đầu test giao tiếp giữa User và Product services...');
  console.log(`📡 User Service: ${USER_SERVICE_URL}`);
  console.log(`📡 Product Service: ${PRODUCT_SERVICE_URL}`);

  // Kiểm tra servers trước
  console.log('\n🔍 Đang kiểm tra servers...');
  const userServerReady = await checkServer(USER_SERVICE_URL, USER_PROTO_PATH, 'user');
  const productServerReady = await checkServer(PRODUCT_SERVICE_URL, PRODUCT_PROTO_PATH, 'product');
  
  if (!userServerReady || !productServerReady) {
    console.error('❌ Một hoặc cả hai servers chưa sẵn sàng!');
    if (!userServerReady) console.error(`   ❌ User Service (${USER_SERVICE_URL}) chưa sẵn sàng`);
    if (!productServerReady) console.error(`   ❌ Product Service (${PRODUCT_SERVICE_URL}) chưa sẵn sàng`);
    console.error('💡 Vui lòng khởi động servers trước:');
    console.error('   npm run start:all');
    console.error('   hoặc: npm run start:user và npm run start:product');
    process.exit(1);
  }
  console.log('✅ Tất cả servers đã sẵn sàng!\n');

  try {
    // Test 1: User service gọi Product service
    await testUserWithProducts();

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Test 2: Product service gọi User service
    await testProductWithUsers();

    console.log('\n✅ Tất cả tests đã hoàn thành!');
    console.log('\n📝 Kết luận:');
    console.log('  - User Service có thể gọi Product Service qua gRPC');
    console.log('  - Product Service có thể gọi User Service qua gRPC');
    console.log('  - Các services giao tiếp với nhau thành công!');
  } catch (error: any) {
    console.error('\n❌ Test thất bại:', error.message);
    process.exit(1);
  } finally {
    userClient.close();
    productClient.close();
  }
}

// Run tests
runTests();

