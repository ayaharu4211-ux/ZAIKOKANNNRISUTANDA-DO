// ========================================
// グローバル変数
// ========================================
const MAX_PRODUCTS = 1000; // スタンダードプランの商品数上限
let products = [];
let categories = [];
let history = [];
let currentEditProductId = null;
let currentEditCategoryId = null;

// ========================================
// 初期化
// ========================================
document.addEventListener('DOMContentLoaded', function() {
    initNavigation();
    loadAllData();
    initEventListeners();
});

// ナビゲーション初期化
function initNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const page = this.dataset.page;
            switchPage(page);
        });
    });
}

// ページ切り替え
function switchPage(pageName) {
    // ナビゲーションボタンのアクティブ状態を更新
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.page === pageName);
    });

    // ページの表示を更新
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageName + 'Page').classList.add('active');

    // ページごとのデータ読み込み
    if (pageName === 'dashboard') loadDashboard();
    if (pageName === 'products') loadProducts();
    if (pageName === 'categories') loadCategories();
    if (pageName === 'stock') loadStockPage();
    if (pageName === 'history') loadHistory();
}

// イベントリスナー初期化
function initEventListeners() {
    // 商品検索
    document.getElementById('productSearch').addEventListener('input', filterProducts);
    document.getElementById('categoryFilter').addEventListener('change', filterProducts);
    document.getElementById('stockFilter').addEventListener('change', filterProducts);

    // 在庫履歴フィルター
    document.getElementById('historyTypeFilter').addEventListener('change', filterHistory);

    // 商品フォーム
    document.getElementById('productForm').addEventListener('submit', saveProduct);

    // カテゴリフォーム
    document.getElementById('categoryForm').addEventListener('submit', saveCategory);

    // カラーピッカー
    document.getElementById('categoryColor').addEventListener('input', function(e) {
        document.getElementById('colorValue').textContent = e.target.value;
    });

    // 在庫変更フォーム
    document.getElementById('stockChangeForm').addEventListener('submit', submitStockChange);
    document.getElementById('stockProductSelect').addEventListener('change', updateCurrentStock);
    document.getElementById('transactionType').addEventListener('change', calculateNewStock);
    document.getElementById('stockQuantity').addEventListener('input', calculateNewStock);
}

// ========================================
// データ読み込み
// ========================================
async function loadAllData() {
    try {
        await Promise.all([
            loadCategoriesData(),
            loadProductsData(),
            loadHistoryData()
        ]);
        loadDashboard();
    } catch (error) {
        console.error('データ読み込みエラー:', error);
        alert('データの読み込みに失敗しました');
    }
}

async function loadCategoriesData() {
    try {
        const response = await fetch('tables/categories?limit=100');
        const result = await response.json();
        categories = result.data || [];
        updateCategorySelects();
    } catch (error) {
        console.error('カテゴリ読み込みエラー:', error);
    }
}

async function loadProductsData() {
    try {
        const response = await fetch('tables/products_standard?limit=1000');
        const result = await response.json();
        products = result.data || [];
        updateProductCount();
    } catch (error) {
        console.error('商品読み込みエラー:', error);
    }
}

async function loadHistoryData() {
    try {
        const response = await fetch('tables/stock_history_standard?limit=1000&sort=-created_at');
        const result = await response.json();
        history = result.data || [];
    } catch (error) {
        console.error('履歴読み込みエラー:', error);
    }
}

// 商品数カウント更新
function updateProductCount() {
    const count = products.length;
    document.getElementById('productCount').textContent = count;
    
    // 商品数上限に近づいた場合の警告
    if (count >= MAX_PRODUCTS) {
        document.getElementById('productCount').style.color = '#ef4444';
    } else if (count >= MAX_PRODUCTS * 0.9) {
        document.getElementById('productCount').style.color = '#f59e0b';
    } else {
        document.getElementById('productCount').style.color = '#10b981';
    }
}

// ========================================
// ダッシュボード
// ========================================
function loadDashboard() {
    // 統計計算
    const totalProducts = products.length;
    const totalStock = products.reduce((sum, p) => sum + (p.stock_quantity || 0), 0);
    const totalValue = products.reduce((sum, p) => sum + (p.stock_quantity || 0) * (p.unit_price || 0), 0);
    const alerts = products.filter(p => p.stock_quantity <= p.min_stock_level);

    // 統計表示
    document.getElementById('statTotalProducts').textContent = totalProducts;
    document.getElementById('statTotalStock').textContent = totalStock.toLocaleString();
    document.getElementById('statTotalValue').textContent = '¥' + totalValue.toLocaleString();
    document.getElementById('statAlerts').textContent = alerts.length;

    // アラート表示
    displayAlerts(alerts);

    // 最近の取引
    displayRecentTransactions();

    // カテゴリ別統計
    displayCategoryStats();
}

function displayAlerts(alerts) {
    const container = document.getElementById('alertsList');
    
    if (alerts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-check-circle"></i>
                <p>在庫アラートはありません</p>
            </div>
        `;
        return;
    }

    container.innerHTML = alerts.slice(0, 5).map(product => {
        const category = categories.find(c => c.id === product.category_id);
        return `
            <div class="alert-item">
                <div class="alert-icon">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <div class="alert-content">
                    <div class="alert-product">${product.name}</div>
                    <div class="alert-message">
                        在庫: ${product.stock_quantity} / 最小在庫: ${product.min_stock_level}
                        ${category ? `(${category.name})` : ''}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function displayRecentTransactions() {
    const container = document.getElementById('recentTransactions');
    const recent = history.slice(0, 10);

    if (recent.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-history"></i>
                <p>取引履歴はありません</p>
            </div>
        `;
        return;
    }

    container.innerHTML = recent.map(item => {
        const iconClass = item.transaction_type === '入庫' ? 'in' : 
                         item.transaction_type === '出庫' ? 'out' : 'adjust';
        const icon = item.transaction_type === '入庫' ? 'fa-arrow-down' : 
                    item.transaction_type === '出庫' ? 'fa-arrow-up' : 'fa-adjust';
        
        return `
            <div class="history-item">
                <div class="history-icon ${iconClass}">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="history-info">
                    <div class="history-product">${item.product_name}</div>
                    <div class="history-details">
                        ${item.transaction_type} ${item.quantity}個 
                        (${item.stock_before} → ${item.stock_after})
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function displayCategoryStats() {
    const container = document.getElementById('categoryStats');
    
    const stats = categories.map(category => {
        const categoryProducts = products.filter(p => p.category_id === category.id);
        const totalStock = categoryProducts.reduce((sum, p) => sum + (p.stock_quantity || 0), 0);
        const totalValue = categoryProducts.reduce((sum, p) => sum + (p.stock_quantity || 0) * (p.unit_price || 0), 0);
        
        return {
            ...category,
            productCount: categoryProducts.length,
            totalStock,
            totalValue
        };
    });

    if (stats.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tags"></i>
                <p>カテゴリがありません</p>
            </div>
        `;
        return;
    }

    container.innerHTML = stats.map(stat => `
        <div class="category-stat-item">
            <div class="category-stat-color" style="background: ${stat.color}"></div>
            <div class="category-stat-info">
                <div class="category-stat-name">${stat.name}</div>
                <div class="category-stat-details">
                    商品数: ${stat.productCount} | 
                    在庫: ${stat.totalStock.toLocaleString()}個 | 
                    金額: ¥${stat.totalValue.toLocaleString()}
                </div>
            </div>
        </div>
    `).join('');
}

// ========================================
// 商品管理
// ========================================
function loadProducts() {
    filterProducts();
}

function filterProducts() {
    const searchTerm = document.getElementById('productSearch').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;
    const stockFilter = document.getElementById('stockFilter').value;

    let filtered = products.filter(product => {
        const matchSearch = product.name.toLowerCase().includes(searchTerm) || 
                          product.sku.toLowerCase().includes(searchTerm);
        const matchCategory = !categoryFilter || product.category_id === categoryFilter;
        
        let matchStock = true;
        if (stockFilter === 'alert') {
            matchStock = product.stock_quantity <= product.min_stock_level;
        } else if (stockFilter === 'out') {
            matchStock = product.stock_quantity === 0;
        }

        return matchSearch && matchCategory && matchStock;
    });

    displayProducts(filtered);
}

function displayProducts(productList) {
    const tbody = document.getElementById('productsTableBody');

    if (productList.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-gray);">
                    <i class="fas fa-inbox" style="font-size: 3rem; display: block; margin-bottom: 1rem;"></i>
                    商品が見つかりませんでした
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = productList.map(product => {
        const category = categories.find(c => c.id === product.category_id);
        let statusBadge = '';
        
        if (product.stock_quantity === 0) {
            statusBadge = '<span class="badge badge-danger">在庫切れ</span>';
        } else if (product.stock_quantity <= product.min_stock_level) {
            statusBadge = '<span class="badge badge-warning">在庫不足</span>';
        } else {
            statusBadge = '<span class="badge badge-success">正常</span>';
        }

        return `
            <tr>
                <td>${product.sku}</td>
                <td><strong>${product.name}</strong></td>
                <td>
                    ${category ? `<span class="badge" style="background: ${category.color}20; color: ${category.color}">${category.name}</span>` : '-'}
                </td>
                <td>¥${product.unit_price.toLocaleString()}</td>
                <td>${product.stock_quantity.toLocaleString()}</td>
                <td>${statusBadge}</td>
                <td>
                    <button class="btn btn-sm btn-secondary" onclick="editProduct('${product.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteProduct('${product.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// 商品モーダル
function openProductModal(productId = null) {
    if (productId) {
        const product = products.find(p => p.id === productId);
        if (product) {
            currentEditProductId = productId;
            document.getElementById('productModalTitle').textContent = '商品編集';
            document.getElementById('productSku').value = product.sku;
            document.getElementById('productName').value = product.name;
            document.getElementById('productCategory').value = product.category_id;
            document.getElementById('productPrice').value = product.unit_price;
            document.getElementById('productStock').value = product.stock_quantity;
            document.getElementById('productMinStock').value = product.min_stock_level;
            document.getElementById('productDescription').value = product.description || '';
        }
    } else {
        // 商品数制限チェック
        if (products.length >= MAX_PRODUCTS) {
            alert(`スタンダードプランでは最大${MAX_PRODUCTS}件まで商品を登録できます。\n商品数の上限に達しました。`);
            return;
        }
        
        currentEditProductId = null;
        document.getElementById('productModalTitle').textContent = '新規商品登録';
        document.getElementById('productForm').reset();
    }
    
    document.getElementById('productModal').classList.add('active');
}

function closeProductModal() {
    document.getElementById('productModal').classList.remove('active');
    currentEditProductId = null;
}

function editProduct(productId) {
    openProductModal(productId);
}

async function saveProduct(e) {
    e.preventDefault();

    const productData = {
        sku: document.getElementById('productSku').value,
        name: document.getElementById('productName').value,
        category_id: document.getElementById('productCategory').value,
        unit_price: parseFloat(document.getElementById('productPrice').value),
        stock_quantity: parseInt(document.getElementById('productStock').value),
        min_stock_level: parseInt(document.getElementById('productMinStock').value),
        description: document.getElementById('productDescription').value
    };

    try {
        if (currentEditProductId) {
            // 更新
            const response = await fetch(`tables/products_standard/${currentEditProductId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(productData)
            });
            
            if (response.ok) {
                await loadProductsData();
                alert('商品を更新しました');
            }
        } else {
            // 商品数制限の再確認
            if (products.length >= MAX_PRODUCTS) {
                alert(`スタンダードプランでは最大${MAX_PRODUCTS}件まで商品を登録できます。`);
                return;
            }
            
            // 新規作成
            const response = await fetch('tables/products_standard', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(productData)
            });
            
            if (response.ok) {
                await loadProductsData();
                alert('商品を登録しました');
            }
        }

        closeProductModal();
        loadProducts();
    } catch (error) {
        console.error('商品保存エラー:', error);
        alert('商品の保存に失敗しました');
    }
}

async function deleteProduct(productId) {
    if (!confirm('この商品を削除してもよろしいですか？')) return;

    try {
        const response = await fetch(`tables/products_standard/${productId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            await loadProductsData();
            loadProducts();
            alert('商品を削除しました');
        }
    } catch (error) {
        console.error('商品削除エラー:', error);
        alert('商品の削除に失敗しました');
    }
}

// ========================================
// カテゴリ管理
// ========================================
function loadCategories() {
    const container = document.getElementById('categoriesGrid');

    if (categories.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tags"></i>
                <p>カテゴリがありません</p>
            </div>
        `;
        return;
    }

    container.innerHTML = categories.map(category => {
        const categoryProducts = products.filter(p => p.category_id === category.id);
        const totalStock = categoryProducts.reduce((sum, p) => sum + (p.stock_quantity || 0), 0);

        return `
            <div class="category-card" style="border-left-color: ${category.color}">
                <div class="category-header">
                    <div class="category-info">
                        <h3>${category.name}</h3>
                        <p>${category.description || ''}</p>
                    </div>
                    <div class="category-actions">
                        <button class="btn btn-sm btn-secondary" onclick="editCategory('${category.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="deleteCategory('${category.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="category-stats">
                    <div class="category-stat">
                        <div class="category-stat-value">${categoryProducts.length}</div>
                        <div class="category-stat-label">商品数</div>
                    </div>
                    <div class="category-stat">
                        <div class="category-stat-value">${totalStock}</div>
                        <div class="category-stat-label">在庫数</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function openCategoryModal(categoryId = null) {
    if (categoryId) {
        const category = categories.find(c => c.id === categoryId);
        if (category) {
            currentEditCategoryId = categoryId;
            document.getElementById('categoryModalTitle').textContent = 'カテゴリ編集';
            document.getElementById('categoryName').value = category.name;
            document.getElementById('categoryDescription').value = category.description || '';
            document.getElementById('categoryColor').value = category.color;
            document.getElementById('colorValue').textContent = category.color;
        }
    } else {
        currentEditCategoryId = null;
        document.getElementById('categoryModalTitle').textContent = '新規カテゴリ作成';
        document.getElementById('categoryForm').reset();
        document.getElementById('colorValue').textContent = '#3b82f6';
    }
    
    document.getElementById('categoryModal').classList.add('active');
}

function closeCategoryModal() {
    document.getElementById('categoryModal').classList.remove('active');
    currentEditCategoryId = null;
}

function editCategory(categoryId) {
    openCategoryModal(categoryId);
}

async function saveCategory(e) {
    e.preventDefault();

    const categoryData = {
        name: document.getElementById('categoryName').value,
        description: document.getElementById('categoryDescription').value,
        color: document.getElementById('categoryColor').value
    };

    try {
        if (currentEditCategoryId) {
            // 更新
            const response = await fetch(`tables/categories/${currentEditCategoryId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(categoryData)
            });
            
            if (response.ok) {
                await loadCategoriesData();
                alert('カテゴリを更新しました');
            }
        } else {
            // 新規作成
            const response = await fetch('tables/categories', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(categoryData)
            });
            
            if (response.ok) {
                await loadCategoriesData();
                alert('カテゴリを作成しました');
            }
        }

        closeCategoryModal();
        loadCategories();
    } catch (error) {
        console.error('カテゴリ保存エラー:', error);
        alert('カテゴリの保存に失敗しました');
    }
}

async function deleteCategory(categoryId) {
    const hasProducts = products.some(p => p.category_id === categoryId);
    
    if (hasProducts) {
        alert('このカテゴリには商品が登録されているため削除できません');
        return;
    }

    if (!confirm('このカテゴリを削除してもよろしいですか？')) return;

    try {
        const response = await fetch(`tables/categories/${categoryId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            await loadCategoriesData();
            loadCategories();
            alert('カテゴリを削除しました');
        }
    } catch (error) {
        console.error('カテゴリ削除エラー:', error);
        alert('カテゴリの削除に失敗しました');
    }
}

function updateCategorySelects() {
    const selects = [
        document.getElementById('productCategory'),
        document.getElementById('categoryFilter')
    ];

    selects.forEach(select => {
        if (select.id === 'categoryFilter') {
            select.innerHTML = '<option value="">すべてのカテゴリ</option>';
        } else {
            select.innerHTML = '<option value="">カテゴリを選択</option>';
        }
        
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
    });
}

// ========================================
// 在庫変更
// ========================================
function loadStockPage() {
    const select = document.getElementById('stockProductSelect');
    select.innerHTML = '<option value="">商品を選択してください</option>';
    
    products.forEach(product => {
        const option = document.createElement('option');
        option.value = product.id;
        option.textContent = `${product.name} (${product.sku})`;
        option.dataset.stock = product.stock_quantity;
        select.appendChild(option);
    });

    document.getElementById('currentStock').value = '';
    document.getElementById('stockQuantity').value = '';
    document.getElementById('newStock').value = '';
    document.getElementById('stockNote').value = '';
}

function updateCurrentStock() {
    const select = document.getElementById('stockProductSelect');
    const selectedOption = select.options[select.selectedIndex];
    
    if (selectedOption.value) {
        document.getElementById('currentStock').value = selectedOption.dataset.stock;
        calculateNewStock();
    } else {
        document.getElementById('currentStock').value = '';
        document.getElementById('newStock').value = '';
    }
}

function calculateNewStock() {
    const currentStock = parseInt(document.getElementById('currentStock').value) || 0;
    const quantity = parseInt(document.getElementById('stockQuantity').value) || 0;
    const type = document.getElementById('transactionType').value;

    let newStock = currentStock;
    
    if (type === '入庫') {
        newStock = currentStock + quantity;
    } else if (type === '出庫') {
        newStock = Math.max(0, currentStock - quantity);
    } else if (type === '調整') {
        newStock = quantity;
    }

    document.getElementById('newStock').value = newStock;
}

async function submitStockChange(e) {
    e.preventDefault();

    const productId = document.getElementById('stockProductSelect').value;
    const product = products.find(p => p.id === productId);
    
    if (!product) {
        alert('商品を選択してください');
        return;
    }

    const transactionType = document.getElementById('transactionType').value;
    const quantity = parseInt(document.getElementById('stockQuantity').value);
    const currentStock = product.stock_quantity;
    const newStock = parseInt(document.getElementById('newStock').value);
    const note = document.getElementById('stockNote').value;

    // 出庫時の在庫不足チェック
    if (transactionType === '出庫' && quantity > currentStock) {
        alert('在庫が不足しています');
        return;
    }

    try {
        // 商品の在庫数を更新
        const updateResponse = await fetch(`tables/products_standard/${productId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stock_quantity: newStock })
        });

        if (!updateResponse.ok) throw new Error('在庫更新失敗');

        // 履歴を記録
        const historyData = {
            product_id: productId,
            product_name: product.name,
            transaction_type: transactionType,
            quantity: quantity,
            stock_before: currentStock,
            stock_after: newStock,
            note: note,
            transaction_date: new Date().toISOString()
        };

        const historyResponse = await fetch('tables/stock_history_standard', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(historyData)
        });

        if (!historyResponse.ok) throw new Error('履歴記録失敗');

        await loadProductsData();
        await loadHistoryData();
        
        alert('在庫変更を実行しました');
        document.getElementById('stockChangeForm').reset();
        loadStockPage();

    } catch (error) {
        console.error('在庫変更エラー:', error);
        alert('在庫変更に失敗しました');
    }
}

// ========================================
// 在庫履歴
// ========================================
function loadHistory() {
    filterHistory();
}

function filterHistory() {
    const typeFilter = document.getElementById('historyTypeFilter').value;
    
    let filtered = history;
    if (typeFilter) {
        filtered = history.filter(h => h.transaction_type === typeFilter);
    }

    displayHistory(filtered);
}

function displayHistory(historyList) {
    const tbody = document.getElementById('historyTableBody');

    if (historyList.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-gray);">
                    <i class="fas fa-history" style="font-size: 3rem; display: block; margin-bottom: 1rem;"></i>
                    履歴がありません
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = historyList.map(item => {
        const date = new Date(item.transaction_date || item.created_at);
        const dateStr = date.toLocaleString('ja-JP', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });

        let typeBadge = '';
        if (item.transaction_type === '入庫') {
            typeBadge = '<span class="badge badge-success">入庫</span>';
        } else if (item.transaction_type === '出庫') {
            typeBadge = '<span class="badge badge-danger">出庫</span>';
        } else {
            typeBadge = '<span class="badge badge-info">調整</span>';
        }

        return `
            <tr>
                <td>${dateStr}</td>
                <td><strong>${item.product_name}</strong></td>
                <td>${typeBadge}</td>
                <td>${item.quantity}</td>
                <td>${item.stock_before}</td>
                <td>${item.stock_after}</td>
                <td>${item.note || '-'}</td>
            </tr>
        `;
    }).join('');
}

// ========================================
// CSV エクスポート
// ========================================
function exportCSV() {
    if (products.length === 0) {
        alert('エクスポートする商品がありません');
        return;
    }

    // CSVヘッダー
    const headers = ['SKU', '商品名', 'カテゴリID', 'カテゴリ名', '単価', '在庫数', '最小在庫レベル', '説明'];
    
    // CSVデータ
    const rows = products.map(product => {
        const category = categories.find(c => c.id === product.category_id);
        return [
            product.sku,
            product.name,
            product.category_id,
            category ? category.name : '',
            product.unit_price,
            product.stock_quantity,
            product.min_stock_level,
            product.description || ''
        ];
    });

    // CSV文字列生成
    let csvContent = '\uFEFF'; // BOM for Excel UTF-8
    csvContent += headers.join(',') + '\n';
    csvContent += rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    // ダウンロード
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    const date = new Date().toISOString().split('T')[0];
    link.setAttribute('href', url);
    link.setAttribute('download', `products_${date}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    alert('CSVファイルをエクスポートしました');
}

// ========================================
// CSV インポート
// ========================================
function importCSV(event) {
    const file = event.target.files[0];
    if (!file) return;

    // 商品数制限チェック
    if (products.length >= MAX_PRODUCTS) {
        alert(`スタンダードプランでは最大${MAX_PRODUCTS}件まで商品を登録できます。\n現在の商品数: ${products.length}`);
        event.target.value = '';
        return;
    }

    const reader = new FileReader();
    
    reader.onload = async function(e) {
        try {
            const text = e.target.result;
            const lines = text.split('\n').filter(line => line.trim());
            
            // ヘッダー行をスキップ
            const dataLines = lines.slice(1);
            
            if (dataLines.length === 0) {
                alert('データが含まれていません');
                return;
            }

            // 登録可能な件数をチェック
            const availableSlots = MAX_PRODUCTS - products.length;
            if (dataLines.length > availableSlots) {
                if (!confirm(`インポートするデータは${dataLines.length}件ですが、登録可能な商品数は残り${availableSlots}件です。\n最初の${availableSlots}件のみインポートしますか？`)) {
                    event.target.value = '';
                    return;
                }
            }

            const importCount = Math.min(dataLines.length, availableSlots);
            let successCount = 0;

            for (let i = 0; i < importCount; i++) {
                const line = dataLines[i];
                const values = parseCSVLine(line);
                
                if (values.length < 7) continue;

                const productData = {
                    sku: values[0],
                    name: values[1],
                    category_id: values[2],
                    unit_price: parseFloat(values[4]) || 0,
                    stock_quantity: parseInt(values[5]) || 0,
                    min_stock_level: parseInt(values[6]) || 0,
                    description: values[7] || ''
                };

                try {
                    const response = await fetch('tables/products_standard', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(productData)
                    });

                    if (response.ok) successCount++;
                } catch (error) {
                    console.error('商品インポートエラー:', error);
                }
            }

            await loadProductsData();
            loadProducts();
            
            alert(`${successCount}件の商品をインポートしました${importCount < dataLines.length ? `\n(残り${dataLines.length - importCount}件は商品数上限のためスキップされました)` : ''}`);
            
        } catch (error) {
            console.error('CSVインポートエラー:', error);
            alert('CSVファイルの読み込みに失敗しました');
        }
        
        event.target.value = '';
    };

    reader.readAsText(file, 'UTF-8');
}

function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    
    result.push(current.trim());
    return result;
}
