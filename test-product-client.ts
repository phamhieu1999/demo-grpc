import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

const PROTO_PATH = join(__dirname, './proto/product.proto');
const SERVER_URL = process.env.PRODUCT_SERVICE_URL || 'localhost:5002';

// Load proto file
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const productProto = grpc.loadPackageDefinition(packageDefinition) as any;
const productService = productProto.product.ProductService;

// Create gRPC client
const client = new productService(
  SERVER_URL,
  grpc.credentials.createInsecure(),
);

// Test functions
async function testCreateProduct() {
  console.log('\n=== Test CreateProduct ===');
  return new Promise((resolve, reject) => {
    client.CreateProduct(
      {
        name: 'Laptop Dell XPS 15',
        description: 'Laptop cao cấp với màn hình 15 inch, CPU Intel i7',
        price: 25000000,
        stock: 50,
        category: 'Electronics',
      },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testGetAllProducts() {
  console.log('\n=== Test GetAllProducts ===');
  return new Promise((resolve, reject) => {
    client.GetAllProducts(
      {
        page: 1,
        limit: 10,
      },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testGetProduct(productId: string) {
  console.log('\n=== Test GetProduct ===');
  return new Promise((resolve, reject) => {
    client.GetProduct(
      { id: productId },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testUpdateProduct(productId: string) {
  console.log('\n=== Test UpdateProduct ===');
  return new Promise((resolve, reject) => {
    client.UpdateProduct(
      {
        id: productId,
        name: 'Laptop Dell XPS 15 (Updated)',
        price: 24000000,
        stock: 45,
      },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testDeleteProduct(productId: string) {
  console.log('\n=== Test DeleteProduct ===');
  return new Promise((resolve, reject) => {
    client.DeleteProduct(
      { id: productId },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testGetProductsByCategory() {
  console.log('\n=== Test GetAllProducts (Filter by Category) ===');
  return new Promise((resolve, reject) => {
    client.GetAllProducts(
      {
        page: 1,
        limit: 10,
        category: 'Electronics',
      },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

// Main test function
async function runTests() {
  console.log('🚀 Bắt đầu test gRPC Product Client...');
  console.log(`📡 Kết nối đến: ${SERVER_URL}`);

  try {
    // Test 1: Create Product
    const createResponse: any = await testCreateProduct();
    const productId = createResponse.id;

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 2: Get All Products
    await testGetAllProducts();

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 3: Get Product by ID
    await testGetProduct(productId);

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 4: Update Product
    await testUpdateProduct(productId);

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 5: Get Products by Category
    await testGetProductsByCategory();

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 6: Delete Product
    await testDeleteProduct(productId);

    console.log('\n✅ Tất cả tests đã hoàn thành!');
  } catch (error: any) {
    console.error('\n❌ Test thất bại:', error.message);
    process.exit(1);
  } finally {
    client.close();
  }
}

// Run tests
runTests();

