// Set test environment variables before any imports
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test_secret_at_least_64_characters_long_xxxxxxxxxxxxxxxxxxxxxxxxxxx'
process.env.DATABASE_URL = 'postgresql://scool:scool_dev_password@localhost:5432/scool_test'
