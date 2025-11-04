from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
from jwt.exceptions import InvalidTokenError

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

# Helper functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        username: str = payload.get("username")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        return {"id": user_id, "username": username}
    except InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

# Optional auth - returns None if no token
async def get_current_user_optional(credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))):
    if not credentials:
        return None
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        username: str = payload.get("username")
        if user_id is None:
            return None
        return {"id": user_id, "username": username}
    except InvalidTokenError:
        return None

# Models
class UserRegister(BaseModel):
    username: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    username: str
    user_id: str

class PostCreate(BaseModel):
    title: str
    content: str
    image: Optional[str] = None  # Base64 encoded image

class PostUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    image: Optional[str] = None

class Post(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    content: str
    image: Optional[str] = None
    author_id: str
    author_name: str
    created_at: str
    updated_at: str
    likes: List[str] = []  # List of user IDs who liked
    likes_count: int = 0

class CommentCreate(BaseModel):
    post_id: str
    content: str

class CommentUpdate(BaseModel):
    content: str

class Comment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    post_id: str
    content: str
    author_id: str
    author_name: str
    created_at: str

# Auth Routes
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user: UserRegister):
    # Check if user exists
    existing_user = await db.users.find_one({"$or": [{"email": user.email}, {"username": user.username}]})
    if existing_user:
        raise HTTPException(status_code=400, detail="User with this email or username already exists")
    
    # Create user
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "username": user.username,
        "email": user.email,
        "password_hash": hash_password(user.password),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    # Create token
    access_token = create_access_token({"sub": user_id, "username": user.username})
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        username=user.username,
        user_id=user_id
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(user: UserLogin):
    # Find user
    db_user = await db.users.find_one({"email": user.email})
    if not db_user or not verify_password(user.password, db_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    
    # Create token
    access_token = create_access_token({"sub": db_user["id"], "username": db_user["username"]})
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        username=db_user["username"],
        user_id=db_user["id"]
    )

# Post Routes
@api_router.get("/posts", response_model=List[Post])
async def get_posts(current_user: Optional[dict] = Depends(get_current_user_optional)):
    posts = await db.posts.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    # Add likes_count to each post
    for post in posts:
        if "likes" not in post:
            post["likes"] = []
        post["likes_count"] = len(post["likes"])
    return posts

@api_router.get("/posts/{post_id}", response_model=Post)
async def get_post(post_id: str, current_user: Optional[dict] = Depends(get_current_user_optional)):
    post = await db.posts.find_one({"id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if "likes" not in post:
        post["likes"] = []
    post["likes_count"] = len(post["likes"])
    return post

@api_router.post("/posts", response_model=Post)
async def create_post(post: PostCreate, current_user: dict = Depends(get_current_user)):
    post_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    post_doc = {
        "id": post_id,
        "title": post.title,
        "content": post.content,
        "image": post.image,
        "author_id": current_user["id"],
        "author_name": current_user["username"],
        "created_at": now,
        "updated_at": now,
        "likes": [],
        "likes_count": 0
    }
    await db.posts.insert_one(post_doc)
    return Post(**post_doc)

@api_router.put("/posts/{post_id}", response_model=Post)
async def update_post(post_id: str, post: PostUpdate, current_user: dict = Depends(get_current_user)):
    existing_post = await db.posts.find_one({"id": post_id})
    if not existing_post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    if existing_post["author_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to update this post")
    
    update_data = {k: v for k, v in post.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.posts.update_one({"id": post_id}, {"$set": update_data})
    updated_post = await db.posts.find_one({"id": post_id}, {"_id": 0})
    if "likes" not in updated_post:
        updated_post["likes"] = []
    updated_post["likes_count"] = len(updated_post["likes"])
    return Post(**updated_post)

@api_router.delete("/posts/{post_id}")
async def delete_post(post_id: str, current_user: dict = Depends(get_current_user)):
    existing_post = await db.posts.find_one({"id": post_id})
    if not existing_post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    if existing_post["author_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to delete this post")
    
    await db.posts.delete_one({"id": post_id})
    await db.comments.delete_many({"post_id": post_id})
    return {"message": "Post deleted successfully"}

# Like Routes
@api_router.post("/posts/{post_id}/like")
async def like_post(post_id: str, current_user: dict = Depends(get_current_user)):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Initialize likes if not exists
    if "likes" not in post:
        post["likes"] = []
    
    # Check if already liked
    if current_user["id"] in post["likes"]:
        raise HTTPException(status_code=400, detail="Already liked")
    
    # Add like
    await db.posts.update_one(
        {"id": post_id},
        {"$push": {"likes": current_user["id"]}}
    )
    
    updated_post = await db.posts.find_one({"id": post_id}, {"_id": 0})
    return {"likes_count": len(updated_post["likes"]), "liked": True}

@api_router.delete("/posts/{post_id}/like")
async def unlike_post(post_id: str, current_user: dict = Depends(get_current_user)):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Check if liked
    if "likes" not in post or current_user["id"] not in post["likes"]:
        raise HTTPException(status_code=400, detail="Not liked yet")
    
    # Remove like
    await db.posts.update_one(
        {"id": post_id},
        {"$pull": {"likes": current_user["id"]}}
    )
    
    updated_post = await db.posts.find_one({"id": post_id}, {"_id": 0})
    likes_count = len(updated_post.get("likes", []))
    return {"likes_count": likes_count, "liked": False}

# Comment Routes
@api_router.get("/posts/{post_id}/comments", response_model=List[Comment])
async def get_comments(post_id: str):
    comments = await db.comments.find({"post_id": post_id}, {"_id": 0}).sort("created_at", 1).to_list(1000)
    return comments

@api_router.post("/comments", response_model=Comment)
async def create_comment(comment: CommentCreate, current_user: dict = Depends(get_current_user)):
    # Verify post exists
    post = await db.posts.find_one({"id": comment.post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    comment_id = str(uuid.uuid4())
    comment_doc = {
        "id": comment_id,
        "post_id": comment.post_id,
        "content": comment.content,
        "author_id": current_user["id"],
        "author_name": current_user["username"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.comments.insert_one(comment_doc)
    return Comment(**comment_doc)

@api_router.put("/comments/{comment_id}", response_model=Comment)
async def update_comment(comment_id: str, comment: CommentUpdate, current_user: dict = Depends(get_current_user)):
    existing_comment = await db.comments.find_one({"id": comment_id})
    if not existing_comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    if existing_comment["author_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to update this comment")
    
    await db.comments.update_one({"id": comment_id}, {"$set": {"content": comment.content}})
    updated_comment = await db.comments.find_one({"id": comment_id}, {"_id": 0})
    return Comment(**updated_comment)

@api_router.delete("/comments/{comment_id}")
async def delete_comment(comment_id: str, current_user: dict = Depends(get_current_user)):
    existing_comment = await db.comments.find_one({"id": comment_id})
    if not existing_comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    if existing_comment["author_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to delete this comment")
    
    await db.comments.delete_one({"id": comment_id})
    return {"message": "Comment deleted successfully"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()