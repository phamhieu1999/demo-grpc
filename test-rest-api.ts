import axios from 'axios';

const USER_SERVICE_URL = process.env.USER_SERVICE_HTTP_URL || 'http://localhost:3001';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_HTTP_URL || 'http://localhost:3002';

// Helper function để kiểm tra server
async function checkServer(url: string, serviceName: string): Promise<boolean> {
  try {
    const response = await axios.get(`${url}/api/health`, { timeout: 3000 });
    return response.status === 200;
  } catch (error: any) {
    if (error.code === 'ECONNREFUSED') {
      console.error(`❌ ${serviceName} chưa sẵn sàng tại ${url}`);
      return false;
    }
    // Nếu không có health endpoint, thử GET users/products
    try {
      await axios.get(`${url}/api/${serviceName === 'User' ? 'users' : 'products'}?page=1&limit=1`, { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  }
}

// Test User Service REST API
async function testUserService() {
  console.log('\n=== Test User Service REST API ===');

  try {
    // Create User
    console.log('\n1. Creating user...');
    const createResponse = await axios.post(`${USER_SERVICE_URL}/api/users`, {
      name: 'Nguyễn Văn REST',
      email: `rest-${Date.now()}@example.com`,
      age: 28,
    });
    console.log('✅ User created:', JSON.stringify(createResponse.data, null, 2));
    const userId = createResponse.data.id;

    // Get All Users
    console.log('\n2. Getting all users...');
    const getAllResponse = await axios.get(`${USER_SERVICE_URL}/api/users?page=1&limit=10`);
    console.log('✅ Users:', JSON.stringify(getAllResponse.data, null, 2));

    // Get User by ID
    console.log('\n3. Getting user by ID...');
    const getOneResponse = await axios.get(`${USER_SERVICE_URL}/api/users/${userId}`);
    console.log('✅ User:', JSON.stringify(getOneResponse.data, null, 2));

    // Update User
    console.log('\n4. Updating user...');
    const updateResponse = await axios.put(`${USER_SERVICE_URL}/api/users/${userId}`, {
      name: 'Nguyễn Văn REST Updated',
      age: 30,
    });
    console.log('✅ User updated:', JSON.stringify(updateResponse.data, null, 2));

    // Get User with Products
    console.log('\n5. Getting user with products...');
    const userWithProductsResponse = await axios.get(
      `${USER_SERVICE_URL}/api/users/${userId}/products`,
    );
    console.log('✅ User with products:', JSON.stringify(userWithProductsResponse.data, null, 2));

    // Delete User
    console.log('\n6. Deleting user...');
    const deleteResponse = await axios.delete(`${USER_SERVICE_URL}/api/users/${userId}`);
    console.log('✅ User deleted:', JSON.stringify(deleteResponse.data, null, 2));

    return true;
  } catch (error: any) {
    console.error('❌ Error:', error.response?.data || error.message);
    return false;
  }
}

// Test Product Service REST API
async function testProductService() {
  console.log('\n=== Test Product Service REST API ===');

  try {
    // Create Product
    console.log('\n1. Creating product...');
    const createResponse = await axios.post(`${PRODUCT_SERVICE_URL}/api/products`, {
      name: 'MacBook Pro M3',
      description: 'Laptop cao cấp Apple với chip M3',
      price: 45000000,
      stock: 30,
      category: 'Electronics',
    });
    console.log('✅ Product created:', JSON.stringify(createResponse.data, null, 2));
    const productId = createResponse.data.id;

    // Get All Products
    console.log('\n2. Getting all products...');
    const getAllResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products?page=1&limit=10`,
    );
    console.log('✅ Products:', JSON.stringify(getAllResponse.data, null, 2));

    // Get Products by Category
    console.log('\n3. Getting products by category...');
    const getByCategoryResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products?category=Electronics&page=1&limit=10`,
    );
    console.log('✅ Products by category:', JSON.stringify(getByCategoryResponse.data, null, 2));

    // Get Product by ID
    console.log('\n4. Getting product by ID...');
    const getOneResponse = await axios.get(`${PRODUCT_SERVICE_URL}/api/products/${productId}`);
    console.log('✅ Product:', JSON.stringify(getOneResponse.data, null, 2));

    // Update Product
    console.log('\n5. Updating product...');
    const updateResponse = await axios.put(`${PRODUCT_SERVICE_URL}/api/products/${productId}`, {
      name: 'MacBook Pro M3 (Updated)',
      price: 44000000,
      stock: 25,
    });
    console.log('✅ Product updated:', JSON.stringify(updateResponse.data, null, 2));

    // Get Product with Users
    console.log('\n6. Getting product with users...');
    const productWithUsersResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products/${productId}/users`,
    );
    console.log('✅ Product with users:', JSON.stringify(productWithUsersResponse.data, null, 2));

    // Delete Product
    console.log('\n7. Deleting product...');
    const deleteResponse = await axios.delete(`${PRODUCT_SERVICE_URL}/api/products/${productId}`);
    console.log('✅ Product deleted:', JSON.stringify(deleteResponse.data, null, 2));

    return true;
  } catch (error: any) {
    console.error('❌ Error:', error.response?.data || error.message);
    return false;
  }
}

// Main test function
async function runTests() {
  console.log('🚀 Bắt đầu test REST API...');
  console.log(`📡 User Service: ${USER_SERVICE_URL}`);
  console.log(`📡 Product Service: ${PRODUCT_SERVICE_URL}`);

  // Kiểm tra servers
  console.log('\n🔍 Đang kiểm tra servers...');
  const userServerReady = await checkServer(USER_SERVICE_URL, 'User');
  const productServerReady = await checkServer(PRODUCT_SERVICE_URL, 'Product');

  if (!userServerReady || !productServerReady) {
    console.error('\n❌ Một hoặc cả hai servers chưa sẵn sàng!');
    if (!userServerReady)
      console.error(`   ❌ User Service (${USER_SERVICE_URL}) chưa sẵn sàng`);
    if (!productServerReady)
      console.error(`   ❌ Product Service (${PRODUCT_SERVICE_URL}) chưa sẵn sàng`);
    console.error('💡 Vui lòng khởi động servers trước:');
    console.error('   npm run start:all');
    process.exit(1);
  }
  console.log('✅ Tất cả servers đã sẵn sàng!\n');

  try {
    // Test User Service
    const userTestResult = await testUserService();

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Test Product Service
    const productTestResult = await testProductService();

    if (userTestResult && productTestResult) {
      console.log('\n✅ Tất cả REST API tests đã hoàn thành!');
      console.log('\n📝 Kết luận:');
      console.log('  - User Service REST API hoạt động tốt');
      console.log('  - Product Service REST API hoạt động tốt');
      console.log('  - Các services giao tiếp với nhau qua REST thành công!');
    } else {
      console.log('\n❌ Một số tests thất bại');
      process.exit(1);
    }
  } catch (error: any) {
    console.error('\n❌ Test thất bại:', error.message);
    process.exit(1);
  }
}

// Run tests
runTests();

