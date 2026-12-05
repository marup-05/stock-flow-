# StockFlow – Smart Inventory & Order Management System

StockFlow is a browser-based inventory and order management application built with HTML, CSS, and Vanilla JavaScript. It helps users manage products, monitor stock levels, process customer orders, and track application activities through a centralized dashboard.

## Features

### Dashboard
- View total products and total orders.
- Monitor total revenue and low-stock products.
- View recent orders.
- View top-selling products.
- Dynamic statistics based on LocalStorage data.

### Product Management
- Add, edit, and delete products.
- Search products by name or SKU.
- Filter products by category.
- Sort products by price and stock quantity.
- Validate product information.
- Prevent duplicate SKUs and invalid negative values.

### Inventory Management
- Increase and decrease product stock.
- Prevent negative stock quantities.
- Configure low-stock thresholds.
- Identify low-stock and out-of-stock products.
- View inventory adjustment history.

### Order Management
- Create orders with multiple products.
- Automatically calculate order totals.
- Automatically deduct stock when an order is created.
- Prevent orders when stock is insufficient.
- Search and filter orders.
- Update order status.
- Cancel orders and restore stock without duplicate restoration.

### Activity Log
- Track product activities.
- Track inventory adjustments.
- Track order creation, status changes, and cancellations.
- Search and filter activity records.
- View activity timestamps.

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- LocalStorage
- Git
- GitHub

## Project Structure

```text
StockFlow/
│
├── index.html
├── README.md
├── AI_USAGE.md
├── AGENTS.md
│
├── css/
│   └── style.css
│
├── js/
│   ├── app.js
│   ├── storage.js
│   ├── products.js
│   ├── inventory.js
│   ├── orders.js
│   ├── dashboard.js
│   └── activity.js
│
└── assets/
```

## Installation and Setup

### Prerequisites
- A modern web browser.
- Visual Studio Code.
- VS Code Live Server extension.

### Run Locally

1. Clone the repository:

git clone https://github.com/marup-05/stock-flow-.git 


2. Open the project folder in Visual Studio Code.

3. Install the Live Server extension if it is not already installed.

4. Right-click `index.html`.

5. Select **Open with Live Server**.

6. The application will open in your browser.

No backend, external database, or package installation is required.

## Data Storage

StockFlow uses the browser's LocalStorage to persist application data.

The application stores:
- Products
- Orders
- Inventory adjustment history
- Activity logs

Data remains available after refreshing the browser in the same browser storage. Clearing browser site data or using a different browser may remove or separate the stored data.

## AI Usage Documentation

AI tools were used during project planning, implementation, and refinement.

For details about the AI tools, prompts, generated code examples, modifications, testing, and corrections, see [AI_USAGE.md](./AI_USAGE.md).

## Author

**Rahman Marup**

- GitHub: https://github.com/marup-05
- Portfolio: https://marup-portfolio.vercel.app/

## License

This project was developed for a Full-Stack Developer Intern Technical Assessment.