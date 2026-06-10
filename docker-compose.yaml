# Use the official PyTorch image with CUDA support built-in
FROM pytorch/pytorch:2.2.0-cuda12.1-cudnn8-runtime

# Set the working directory inside the container
WORKDIR /app

# Download the compiled uv binary directly from Astral's official Docker image.
# This is the fastest, cleanest way to get uv into a container without installing build tools.
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

# Set uv to compile bytecode for faster startup times
ENV UV_COMPILE_BYTECODE=1

# Copy only the requirements first to leverage Docker layer caching
COPY requirements.txt .

# Use uv to install dependencies directly into the system Python environment.
RUN uv pip install --system --no-cache -r requirements.txt

# Copy your application script and the Kaggle model weights
# (Ensure model_seg_final.pt is in the same folder as this Dockerfile before building)
COPY app.py .
COPY model_seg_final.pt .

# Expose the port FastAPI runs on
EXPOSE 8000

# Start the server
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]