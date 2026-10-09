# PropNexa — Production Deployment Guide

## Production Platform: Vercel / Render / Docker
1. **Frontend Deployment (Vercel)**:
   - Connect Git repository to Vercel.
   - Set environment variables in Vercel project settings:
     `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_ML_SERVICE_URL`.

2. **Python ML Microservice Deployment (Render / Railway / Render)**:
   - Deploy `ml_service/` folder as a Python web service.
   - Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
