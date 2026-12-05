# AI Usage Documentation

## 1. AI Tools Used

- ChatGPT
- OpenCode

## 2. Prompts Used

### Prompt 1: Project Setup & Dashboard UI

I am building a project named **StockFlow – Smart Inventory & Order Management System** for a Full-Stack Developer Intern Technical Assessment.

## 1. Technology Restrictions
- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- LocalStorage for data persistence (implemented in later stages).
- Git and GitHub.
- Do NOT use React, Next.js, Vue, or any frontend framework.
- Do NOT use a backend or external database.

## 2. First Inspect the Project
Inspect my existing project structure before making changes.

Use these existing files:
- index.html
- css/style.css
- js/app.js

Do not create unnecessary files or modify unrelated files.

## 3. Dashboard Design

Create a modern, professional inventory management dashboard.

Design requirements:
- Modern dark theme.
- Fixed left sidebar.
- StockFlow logo and subtitle.
- Sidebar navigation with icons.
- Main dashboard header with title and subtitle.
- Welcome banner with gradient background.
- Four statistics cards:
  1. Total Products
  2. Total Orders
  3. Total Revenue
  4. Low-stock Products
- Recent Orders section.
- Top-selling Products section.
- Clean typography, spacing, borders, and professional styling.
- Responsive design for desktop, tablet, and mobile.

Use my provided dashboard screenshot as a visual reference if available.

Do not permanently hardcode the screenshot's sample statistics. Use temporary sample data only for the initial UI preview.

## 4. Navigation Requirements (Very Important)

Implement fully functional Single Page Application (SPA)-style navigation using Vanilla JavaScript.

Create five separate content sections inside the same index.html:

1. Dashboard
2. Products
3. Inventory
4. Orders
5. Activity

Navigation functionality:
- Clicking a sidebar menu item must display its corresponding section.
- Hide all other sections when one section is active.
- Update the active sidebar menu styling.
- Keep the sidebar visible while switching sections.
- Update the browser URL hash when navigating.

Example URLs:
- #dashboard
- #products
- #inventory
- #orders
- #activity

Additional requirements:
- Support browser Back and Forward navigation.
- Support direct navigation using URL hashes.
- Preserve the correct active section after page refresh.
- Do not reload the entire page when switching sections.
- Use one index.html file only.
- Do not create separate HTML pages for each module.
- Keep navigation logic simple and readable.

For now, the four non-dashboard sections can contain simple placeholder headings. Their actual functionality will be implemented in later development stages.

## 5. Coding Instructions
1. Keep HTML, CSS, and JavaScript in separate files.
2. Use simple and readable Vanilla JavaScript.
3. Use semantic HTML.
4. Write clean and understandable code.
5. Use proper CSS organization.
6. Ensure all navigation buttons work.
7. Do not introduce unnecessary libraries or dependencies.
8. Do not implement Product, Inventory, or Order business logic yet.
9. Do not modify README.md, AI_USAGE.md, or AGENTS.md.
10. Do not unnecessarily change the existing project structure.

## 6. Completion Report

After completing the task:
- List all files you modified.
- Explain what you implemented in each file.
- Explain how the navigation works.
- Explain how to run the project using VS Code Live Server.
- Mention any unfinished functionality honestly.
- Do not claim that unfinished features are complete.

**Important:** Complete only the project setup and initial dashboard UI. Do not start implementing the next development stages.

---

### Prompt 2: Logo Redesign & Products Management

Continue developing my existing StockFlow project.

I want to complete two tasks in this stage:

## Task 1: Redesign Logo and Browser Favicon

Redesign the current StockFlow logo.

Logo requirements:
- Do NOT use a box, package, or cube icon.
- Create a unique and modern inventory-related symbol using stock bars and a circular flow/arrow concept.
- The design should look professional and fit the existing dark dashboard theme.
- Keep the StockFlow brand name beside the symbol.
- Update every existing logo instance.
- Update the browser tab favicon to match the new logo.
- Keep the logo clean and recognizable at small favicon sizes.
- Prefer inline SVG or the existing favicon approach.
- Do not add external icon libraries.

## Task 2: Implement the Products Page

The Products page is currently an empty placeholder. Make it fully functional.

Product fields:
- Unique ID
- Product Name
- SKU
- Category
- Price
- Stock Quantity
- Low-stock Threshold

Required functionality:

1. Add a new product.
2. Edit an existing product.
3. Delete a product with a confirmation dialog.
4. Search products by name or SKU.
5. Filter products by category.
6. Sort products by price and stock quantity.
7. Validate all required fields.
8. Prevent duplicate SKUs.
9. Prevent negative price, stock quantity, and threshold values.
10. Display a clear empty state when no products exist.
11. Show appropriate success and error messages.

## LocalStorage

- Save products in LocalStorage.
- Load saved products when the application starts.
- Keep product data after refreshing the browser.
- Use the existing js/storage.js file if appropriate.

## Design Requirements

- Follow the existing StockFlow dashboard design.
- Maintain the current dark theme, colors, typography, spacing, and sidebar.
- Make the Products page responsive on desktop, tablet, and mobile.
- Use a clean product table or responsive layout.
- Add a clear Add Product button.
- Use a modal or suitable form for adding and editing products.

## Important Project Restrictions

- Use only HTML5, CSS3, and Vanilla JavaScript ES6+.
- Do not use React, Next.js, Vue, or any frontend framework.
- Do not add a backend or external database.
- Preserve the existing five-section SPA navigation.
- Do not break Dashboard, Inventory, Orders, or Activity navigation.
- Do not implement Inventory, Orders, or Activity functionality yet.
- Do not unnecessarily change unrelated files.
- Inspect the existing code before making changes.
- Reuse the existing project structure and JavaScript modules.

## Completion Report

After finishing:
1. List the exact files modified.
2. Explain the new logo and favicon implementation.
3. Explain the Products functionality.
4. Explain how LocalStorage works.
5. Tell me how to test each feature.
6. Mention any unfinished functionality honestly.

Complete only these two tasks in this stage.

---

### Prompt 3: Inventory Management

Continue my existing StockFlow project. Implement the Inventory Management page.

Requirements:
1. Display all existing products from the Products module with their current stock quantities.
2. Allow increasing stock.
3. Allow decreasing stock.
4. Never allow stock to become negative.
5. Allow updating each product's low-stock threshold.
6. Display Low Stock and Out of Stock products.
7. Maintain stock adjustment history with product name, adjustment type, quantity, previous stock, new stock, and timestamp.
8. Save stock changes and adjustment history in LocalStorage.
9. Show success/error messages and proper empty states.
10. Make the page responsive.

Important:
- Reuse existing products from js/storage.js and js/products.js.
- Update the original product's stock quantity. Do not create duplicate product records.
- Keep Products CRUD and existing Dashboard working.
- Preserve the current logo, favicon, theme, sidebar, and SPA navigation.
- Use only HTML, CSS, and Vanilla JavaScript.
- Inspect existing code before editing.
- Do not implement Orders or Activity yet.
- Do not modify unrelated files.

After completion, list modified files and explain how to test all Inventory features. Do not claim unfinished features are complete.

---

### Prompt 4: Orders Management

Continue developing my existing StockFlow project.

Implement the complete Orders Management page.

## Order Features

1. Create a new order.
2. Select existing products from the Products module.
3. Add multiple products and quantities to one order.
4. Automatically calculate subtotal and total amount.
5. Generate a unique order ID.
6. Display all orders in a table.
7. View complete order details.
8. Search orders by order ID or customer name.
9. Filter orders by status.
10. Update order status.
11. Cancel an order with confirmation.

## Important Business Rules

- Creating an order must automatically decrease the corresponding product stock.
- Prevent orders when requested quantity exceeds available stock.
- Prevent orders with zero or invalid quantities.
- Cancelling an order must restore its product stock.
- Cancelling the same order multiple times must never restore stock more than once.
- A completed order cannot be changed back to Pending.
- Update product stock in the existing LocalStorage product records.
- Record stock changes in the existing inventory adjustment history where appropriate.

## Order Information

Each order should contain:
- Unique order ID
- Customer name
- Selected products
- Product quantities
- Unit prices
- Total amount
- Order status
- Created timestamp

## LocalStorage

- Persist orders in LocalStorage.
- Load existing orders after refresh.
- Reuse existing Products and Inventory storage logic.
- Never create duplicate product records.

## UI Requirements

- Follow the existing StockFlow dark dashboard design.
- Add an organized order table.
- Add Create Order modal/form.
- Add Order Details view/modal.
- Add confirmation before cancellation.
- Include empty states and success/error notifications.
- Ensure responsive desktop, tablet, and mobile layouts.

## Restrictions

- Use HTML5, CSS3, and Vanilla JavaScript only.
- No backend or external database.
- Preserve existing logo, favicon, sidebar, and SPA navigation.
- Keep Products and Inventory functionality working.
- Inspect existing code before editing.
- Do not implement Activity Log or Dashboard real statistics yet.
- Avoid modifying unrelated files.

## Completion Report

List modified files, explain order-stock integration, and provide testing instructions. Report unfinished functionality honestly.

---

### Prompt 5: Dashboard Real LocalStorage Data

Implement real LocalStorage data in the existing StockFlow Dashboard.

Requirements:
- Replace all sample/static dashboard data with real data.
- Show total products, total orders, total revenue, and low-stock products.
- Display recent orders and top-selling products using existing stored data.
- Calculate revenue from valid completed orders only.
- Update dashboard automatically when Products, Inventory, or Orders change.
- Show proper empty states when no data exists.
- Keep the existing UI design and make it responsive on desktop, tablet, and mobile.

Important:
- Use the existing storage.js and project structure.
- Do not change existing business logic.
- Do not add libraries or unnecessary features.
- Do not modify unrelated files.
- Test dashboard calculations and existing modules.
- Report modified files and test results.

**Note:** This is the original prompt used during dashboard implementation. The completed-orders-only revenue instruction was later identified as incorrect for the intended dashboard calculation and corrected. The correction is documented below.

---

## 3. Examples of AI-Generated Code Used

AI-generated code was used and integrated into the following project features:

### 3.1 SPA Navigation
**Files:** `index.html`, `js/app.js`

- JavaScript navigation logic for switching between Dashboard, Products, Inventory, Orders, and Activity.
- URL hash updates and handling browser Back/Forward navigation.
- Active navigation item updates.

### 3.2 Product Management
**Files:** `js/products.js`, `js/storage.js`

- Product creation, editing, and deletion logic.
- Product search, category filtering, and sorting.
- Form validation and duplicate SKU checking.
- LocalStorage-based product persistence.

### 3.3 Inventory Management
**Files:** `js/inventory.js`, `js/storage.js`

- Stock increase and decrease operations.
- Negative stock prevention.
- Low-stock and out-of-stock detection.
- Inventory adjustment history and LocalStorage persistence.

### 3.4 Order Management
**Files:** `js/orders.js`, `js/storage.js`

- Order creation with multiple products.
- Automatic stock deduction and total calculation.
- Insufficient-stock validation.
- Order cancellation and stock restoration.
- Prevention of repeated stock restoration.

### 3.5 Dashboard Statistics
**Files:** `js/dashboard.js`, `index.html`

- Dynamic statistics from LocalStorage.
- Recent orders and top-selling products.
- Revenue calculation using valid non-cancelled orders.
- Dashboard updates when stored application data changes.
- Empty-state handling.

**Note:** The descriptions above identify the AI-generated code areas and functionality used in the project. They are feature summaries, not copied source-code excerpts.

---

## 4. Modifications and Refinements to AI-Generated Code

I used ChatGPT to plan and review the implementation and OpenCode to inspect, generate, and modify project code based on my prompts.

I reviewed the implementation and requested corrections or refinements through OpenCode when necessary.

Examples include:

1. **Dashboard revenue calculation:** I identified that counting only completed orders did not match the intended revenue calculation. I asked OpenCode to correct the calculation.
2. **Dashboard UI:** I requested updates to the revenue label and description so they matched the corrected calculation.
3. **Module integration:** I tested Products, Inventory, Orders, and Activity together and requested corrections where integration or expected behavior needed improvement.
4. **Responsive layout:** I requested responsive behavior and checked the interface at different viewport sizes.

I did not claim that I manually rewrote all AI-generated code. I used AI tools to make the requested code changes, then reviewed and tested the results.

---

## 5. Testing of AI-Generated Code

I used both automated testing and manual browser testing.

### 5.1 Automated Testing

The reported automated test results after the final dashboard revenue correction were:

| Module | Test Results |
|---|---:|
| Dashboard | 98/98 passed |
| Products and Inventory | 63/63 passed |
| Orders | 84/84 passed |
| Order stock validation | 7/7 passed |
| Activity Log | 77/77 passed |
| **Total** | **329/329 passed** |

No uncaught browser console errors were reported during the final automated checks.

### 5.2 Manual Testing

I manually checked the following features in the browser:

- **Products:** Adding, editing, deleting, searching, filtering, sorting, and data persistence after refresh.
- **Inventory:** Increasing and decreasing stock, updating thresholds, checking stock statuses, and adjustment history.
- **Orders:** Creating orders, checking automatic stock deduction, preventing insufficient-stock orders, changing status, cancelling orders, and checking stock restoration.
- **Activity:** Checking activity entries, descriptions, timestamps, searching, and filtering.
- **Dashboard:** Checking statistics, recent orders, top-selling products, revenue, and empty states.

### 5.3 Responsive Testing

The project was checked at these viewport widths:

- Desktop: 1440px
- Laptop: 1024px
- Tablet: 768px
- Mobile: 390px

---

## 6. AI Correction Log

### Dashboard Revenue Calculation

**Incorrect initial instruction:** Calculate dashboard revenue from valid completed orders only.

**Why it was incorrect:** Pending, Processing, and Shipped orders are also valid, non-cancelled orders. Counting only Completed orders understated the dashboard revenue and ignored active orders.

**Correction requested and applied through OpenCode:**

- Include valid Pending, Processing, Shipped, and Completed orders in total revenue.
- Exclude Cancelled orders.
- Calculate revenue by summing each valid order's stored item line totals instead of relying only on the order-level total.
- Update the revenue badge and description so the UI no longer says revenue is completed-only.
- Keep recent orders and top-selling product calculations unchanged.

**Verification:**

- Tested all five order statuses.
- Pending, Processing, Shipped, and Completed were included.
- Cancelled was excluded.
- Dashboard, Orders, Products, Inventory, and Activity automated checks were rerun.
- Final reported automated test results: 329/329 passed.
- Responsive Dashboard checks were also rerun.

---

## 7. Conclusion

AI tools helped me plan, implement, review, and refine the StockFlow project.

I reviewed the generated implementation, tested the main application features, identified an incorrect revenue calculation instruction, and requested its correction.

I understand that AI-generated code must be reviewed and tested before being used in a project. I used the project requirements and testing results to verify the implementation rather than relying only on AI-generated output.