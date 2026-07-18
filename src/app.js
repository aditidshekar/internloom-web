const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes          = require('./modules/auth/auth.routes');
const studentRoutes       = require('./modules/students/students.routes');
const companyRoutes       = require('./modules/companies/companies.routes');
const listingRoutes       = require('./modules/listings/listings.routes');
const applicationRoutes   = require('./modules/applications/applications.routes');
const notificationRoutes  = require('./modules/notifications/notifications.routes');
const auditRoutes         = require('./modules/audit/audit.routes');

const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const rateLimiter = require('./middleware/rateLimiter');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Apply rate limiter to all /api routes
app.use('/api', rateLimiter);

app.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok' }, error: null }));

app.use('/api/auth',          authRoutes);
app.use('/api/students',      studentRoutes);
app.use('/api/companies',     companyRoutes);
app.use('/api/listings',      listingRoutes);
app.use('/api/applications',  applicationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/audit',         auditRoutes);

app.use(notFoundHandler);
app.use(errorHandler); // must be registered last

module.exports = app;
