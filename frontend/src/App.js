import { useState, useEffect } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { PenSquare, LogOut, User, MessageSquare, Calendar, Edit, Trash2, Heart, X, Image as ImageIcon, Menu, ShoppingBag } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const getAuthHeader = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const BlogFeed = () => {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [loading, setLoading] = useState(true);
  
  const [authForm, setAuthForm] = useState({
    username: '',
    email: '',
    password: ''
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const username = localStorage.getItem('username');
    const userId = localStorage.getItem('user_id');
    if (token && username) {
      setUser({ username, id: userId });
    }
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/posts`, { headers: getAuthHeader() });
      setPosts(response.data);
    } catch (error) {
      toast.error('Failed to fetch posts');
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
      const payload = authMode === 'login' 
        ? { email: authForm.email, password: authForm.password }
        : authForm;
      
      const response = await axios.post(`${API}${endpoint}`, payload);
      
      localStorage.setItem('token', response.data.access_token);
      localStorage.setItem('username', response.data.username);
      localStorage.setItem('user_id', response.data.user_id);
      
      setUser({ username: response.data.username, id: response.data.user_id });
      setShowAuthModal(false);
      setAuthForm({ username: '', email: '', password: '' });
      toast.success(`Successfully ${authMode === 'login' ? 'logged in' : 'registered'}!`);
      fetchPosts();
    } catch (error) {
      toast.error(error.response?.data?.detail || `${authMode} failed`);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('user_id');
    setUser(null);
    toast.success('Logged out successfully');
    fetchPosts();
  };

  const handleLike = async (postId, e) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Please login to like posts');
      return;
    }

    const post = posts.find(p => p.id === postId);
    const isLiked = post.likes.includes(user.id);

    // Optimistic update
    setPosts(posts.map(p => {
      if (p.id === postId) {
        return {
          ...p,
          likes: isLiked 
            ? p.likes.filter(id => id !== user.id)
            : [...p.likes, user.id],
          likes_count: isLiked ? p.likes_count - 1 : p.likes_count + 1
        };
      }
      return p;
    }));

    try {
      if (isLiked) {
        await axios.delete(`${API}/posts/${postId}/like`, { headers: getAuthHeader() });
      } else {
        await axios.post(`${API}/posts/${postId}/like`, {}, { headers: getAuthHeader() });
      }
    } catch (error) {
      // Revert on error
      fetchPosts();
      toast.error('Failed to update like');
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="min-h-screen" data-testid="blog-feed">
      {/* Hero Header - Bombon Style */}
      <div className="hero-gradient">
        <nav className="container mx-auto px-6 py-6 flex justify-between items-center relative z-10">
          <h1 className="logo-text" data-testid="app-title">BLOGSPHERE</h1>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Button
                  onClick={() => navigate('/create')}
                  className="btn-primary"
                  data-testid="create-post-btn"
                >
                  <PenSquare className="w-4 h-4 mr-2" />
                  Write
                </Button>
                <div className="user-badge">
                  <User className="w-4 h-4" />
                  <span className="text-sm" data-testid="username-display">{user.username}</span>
                </div>
                <Button
                  onClick={handleLogout}
                  variant="ghost"
                  size="sm"
                  data-testid="logout-btn"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <Button onClick={() => setShowAuthModal(true)} className="btn-primary" data-testid="login-register-btn">
                Login
              </Button>
            )}
          </div>
        </nav>
        
        <div className="container mx-auto px-6 py-24 text-center relative z-10">
          <h2 className="hero-title" data-testid="hero-title">
            STORIES THAT MATTER
          </h2>
          <p className="hero-subtitle" data-testid="hero-subtitle">
            In the land of ideas, creativity holds the crown.
            <br />Experience the elegance of storytelling in its finest form.
          </p>
        </div>
      </div>

      {/* Posts Grid */}
      <div className="container mx-auto px-6 py-20">
        {loading ? (
          <div className="text-center py-20">
            <div className="loading-spinner" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20" data-testid="no-posts-message">
            <PenSquare className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <p className="text-xl font-bold text-gray-700">No posts yet. Be the first to write!</p>
          </div>
        ) : (
          <div className="posts-grid">
            {posts.map((post) => {
              const isLiked = user && post.likes.includes(user.id);
              return (
                <Card
                  key={post.id}
                  className="post-card"
                  data-testid={`post-card-${post.id}`}
                >
                  {post.image && (
                    <div className="post-image-container" onClick={() => navigate(`/post/${post.id}`)}>
                      <img 
                        src={post.image} 
                        alt={post.title} 
                        className="post-image"
                        data-testid={`post-image-${post.id}`}
                      />
                    </div>
                  )}
                  <CardHeader onClick={() => navigate(`/post/${post.id}`)}>
                    <div className="flex items-center gap-2 text-sm text-gray-600 mb-2 font-medium">
                      <User className="w-4 h-4" />
                      <span data-testid={`post-author-${post.id}`}>{post.author_name}</span>
                      <span>•</span>
                      <Calendar className="w-4 h-4" />
                      <span data-testid={`post-date-${post.id}`}>{formatDate(post.created_at)}</span>
                    </div>
                    <CardTitle className="post-title" data-testid={`post-title-${post.id}`}>{post.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="post-excerpt" onClick={() => navigate(`/post/${post.id}`)} data-testid={`post-content-${post.id}`}>
                      {post.content.substring(0, 130)}{post.content.length > 130 ? '...' : ''}
                    </p>
                    <div className="flex items-center justify-between mt-6">
                      <Button
                        onClick={(e) => handleLike(post.id, e)}
                        variant="ghost"
                        size="sm"
                        className={`like-button ${isLiked ? 'liked' : ''}`}
                        data-testid={`like-button-${post.id}`}
                      >
                        <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
                        <span className="font-bold" data-testid={`like-count-${post.id}`}>{post.likes_count}</span>
                      </Button>
                      <div className="flex items-center text-sm font-semibold text-gray-700">
                        <MessageSquare className="w-4 h-4 mr-1" />
                        <span>Read More</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Auth Modal */}
      <Dialog open={showAuthModal} onOpenChange={setShowAuthModal}>
        <DialogContent data-testid="auth-modal">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black uppercase" data-testid="auth-modal-title">{authMode === 'login' ? 'Welcome Back' : 'Join Us'}</DialogTitle>
            <DialogDescription className="text-base">
              {authMode === 'login' ? 'Login to your account' : 'Create your account to start writing'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <Label htmlFor="username" className="font-bold">Username</Label>
                <Input
                  id="username"
                  value={authForm.username}
                  onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                  required
                  data-testid="auth-username-input"
                />
              </div>
            )}
            <div>
              <Label htmlFor="email" className="font-bold">Email</Label>
              <Input
                id="email"
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                required
                data-testid="auth-email-input"
              />
            </div>
            <div>
              <Label htmlFor="password" className="font-bold">Password</Label>
              <Input
                id="password"
                type="password"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                required
                data-testid="auth-password-input"
              />
            </div>
            <Button type="submit" className="w-full btn-primary" data-testid="auth-submit-btn">
              {authMode === 'login' ? 'Login' : 'Register'}
            </Button>
            <p className="text-center text-sm">
              {authMode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                className="font-bold underline"
                data-testid="auth-mode-toggle"
              >
                {authMode === 'login' ? 'Register' : 'Login'}
              </button>
            </p>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const PostDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentContent, setCommentContent] = useState('');
  const [loading, setLoading] = useState(true);
  const user = localStorage.getItem('username');
  const userId = localStorage.getItem('user_id');

  useEffect(() => {
    fetchPost();
    fetchComments();
  }, [id]);

  const fetchPost = async () => {
    try {
      const response = await axios.get(`${API}/posts/${id}`, { headers: getAuthHeader() });
      setPost(response.data);
    } catch (error) {
      toast.error('Failed to fetch post');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    try {
      const response = await axios.get(`${API}/posts/${id}/comments`);
      setComments(response.data);
    } catch (error) {
      console.error('Failed to fetch comments');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please login to comment');
      return;
    }
    try {
      await axios.post(
        `${API}/comments`,
        { post_id: id, content: commentContent },
        { headers: getAuthHeader() }
      );
      setCommentContent('');
      fetchComments();
      toast.success('Comment added!');
    } catch (error) {
      toast.error('Failed to add comment');
    }
  };

  const handleDeletePost = async () => {
    if (window.confirm('Are you sure you want to delete this post?')) {
      try {
        await axios.delete(`${API}/posts/${id}`, { headers: getAuthHeader() });
        toast.success('Post deleted');
        navigate('/');
      } catch (error) {
        toast.error('Failed to delete post');
      }
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await axios.delete(`${API}/comments/${commentId}`, { headers: getAuthHeader() });
      fetchComments();
      toast.success('Comment deleted');
    } catch (error) {
      toast.error('Failed to delete comment');
    }
  };

  const handleLike = async () => {
    if (!userId) {
      toast.error('Please login to like posts');
      return;
    }

    const isLiked = post.likes.includes(userId);

    // Optimistic update
    setPost({
      ...post,
      likes: isLiked 
        ? post.likes.filter(id => id !== userId)
        : [...post.likes, userId],
      likes_count: isLiked ? post.likes_count - 1 : post.likes_count + 1
    });

    try {
      if (isLiked) {
        await axios.delete(`${API}/posts/${id}/like`, { headers: getAuthHeader() });
      } else {
        await axios.post(`${API}/posts/${id}/like`, {}, { headers: getAuthHeader() });
      }
    } catch (error) {
      // Revert on error
      fetchPost();
      toast.error('Failed to update like');
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#e8e4f0]">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (!post) return null;

  const isLiked = userId && post.likes.includes(userId);

  return (
    <div className="min-h-screen bg-[#e8e4f0]" data-testid="post-detail">
      <nav className="bg-white/80 backdrop-blur-sm border-b-3 border-[#1a1a1a] sticky top-0 z-10">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center">
          <Button onClick={() => navigate('/')} variant="ghost" className="font-bold" data-testid="back-to-home-btn">
            ← Back
          </Button>
          {post.author_id === userId && (
            <div className="flex gap-2">
              <Button onClick={() => navigate(`/edit/${post.id}`)} variant="outline" data-testid="edit-post-btn">
                <Edit className="w-4 h-4 mr-2" />
                Edit
              </Button>
              <Button onClick={handleDeletePost} variant="destructive" data-testid="delete-post-btn">
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            </div>
          )}
        </div>
      </nav>

      <div className="container mx-auto px-6 py-12 max-w-5xl">
        <article className="post-detail-card">
          {post.image && (
            <div className="post-detail-image-container">
              <img src={post.image} alt={post.title} className="post-detail-image" data-testid="post-detail-image" />
            </div>
          )}
          <h1 className="post-detail-title" data-testid="post-detail-title">{post.title}</h1>
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4 text-gray-700">
              <div className="flex items-center gap-2 font-semibold">
                <User className="w-5 h-5" />
                <span data-testid="post-detail-author">{post.author_name}</span>
              </div>
              <span>•</span>
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                <span data-testid="post-detail-date">{formatDate(post.created_at)}</span>
              </div>
            </div>
            <Button
              onClick={handleLike}
              variant="ghost"
              size="lg"
              className={`like-button-detail ${isLiked ? 'liked' : ''}`}
              data-testid="post-detail-like-button"
            >
              <Heart className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`} />
              <span data-testid="post-detail-like-count">{post.likes_count}</span>
            </Button>
          </div>
          <div className="post-detail-content" data-testid="post-detail-content">
            {post.content}
          </div>
        </article>

        {/* Comments Section */}
        <div className="mt-16">
          <h2 className="text-3xl font-black mb-8 flex items-center gap-2 uppercase" data-testid="comments-title">
            <MessageSquare className="w-7 h-7" />
            Comments ({comments.length})
          </h2>

          {user && (
            <Card className="mb-8">
              <CardContent className="pt-6">
                <form onSubmit={handleAddComment} className="space-y-4">
                  <Textarea
                    placeholder="Share your thoughts..."
                    value={commentContent}
                    onChange={(e) => setCommentContent(e.target.value)}
                    required
                    rows={3}
                    data-testid="comment-input"
                  />
                  <Button type="submit" className="btn-primary" data-testid="submit-comment-btn">
                    Post Comment
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="space-y-4">
            {comments.length === 0 ? (
              <p className="text-center text-gray-600 py-8 font-semibold" data-testid="no-comments-message">No comments yet. Be the first to comment!</p>
            ) : (
              comments.map((comment) => (
                <Card key={comment.id} className="comment-card" data-testid={`comment-${comment.id}`}>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2 text-sm text-gray-700 font-semibold">
                        <User className="w-4 h-4" />
                        <span data-testid={`comment-author-${comment.id}`}>{comment.author_name}</span>
                        <span>•</span>
                        <span data-testid={`comment-date-${comment.id}`}>{formatDate(comment.created_at)}</span>
                      </div>
                      {comment.author_id === userId && (
                        <Button
                          onClick={() => handleDeleteComment(comment.id)}
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          data-testid={`delete-comment-${comment.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    <p className="text-gray-700" data-testid={`comment-content-${comment.id}`}>{comment.content}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const CreatePost = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const isEdit = !!id;

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      toast.error('Please login to create posts');
      navigate('/');
      return;
    }
    if (isEdit) {
      fetchPost();
    }
  }, [id]);

  const fetchPost = async () => {
    try {
      const response = await axios.get(`${API}/posts/${id}`);
      setTitle(response.data.title);
      setContent(response.data.content);
      if (response.data.image) {
        setImage(response.data.image);
        setImagePreview(response.data.image);
      }
    } catch (error) {
      toast.error('Failed to fetch post');
      navigate('/');
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size should be less than 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result);
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setImage(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await axios.put(
          `${API}/posts/${id}`,
          { title, content, image },
          { headers: getAuthHeader() }
        );
        toast.success('Post updated!');
      } else {
        const response = await axios.post(
          `${API}/posts`,
          { title, content, image },
          { headers: getAuthHeader() }
        );
        toast.success('Post created!');
        navigate(`/post/${response.data.id}`);
        return;
      }
      navigate(`/post/${id}`);
    } catch (error) {
      toast.error(`Failed to ${isEdit ? 'update' : 'create'} post`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#e8e4f0]" data-testid="create-post-page">
      <nav className="bg-white/80 backdrop-blur-sm border-b-3 border-[#1a1a1a]">
        <div className="container mx-auto px-6 py-4">
          <Button onClick={() => navigate('/')} variant="ghost" className="font-bold" data-testid="cancel-btn">
            ← Cancel
          </Button>
        </div>
      </nav>

      <div className="container mx-auto px-6 py-12 max-w-5xl">
        <Card className="post-detail-card">
          <CardHeader>
            <CardTitle className="text-4xl font-black uppercase" data-testid="create-post-title">{isEdit ? 'Edit Post' : 'Create New Post'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Image Upload */}
              <div>
                <Label className="text-lg font-bold mb-3 block">Cover Image (Optional)</Label>
                {imagePreview ? (
                  <div className="relative">
                    <img src={imagePreview} alt="Preview" className="w-full h-80 object-cover rounded-2xl border-3 border-[#1a1a1a]" data-testid="image-preview" />
                    <Button
                      type="button"
                      onClick={handleRemoveImage}
                      variant="destructive"
                      size="sm"
                      className="absolute top-4 right-4"
                      data-testid="remove-image-btn"
                    >
                      <X className="w-4 h-4 mr-1" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <div className="border-3 border-dashed border-[#1a1a1a] rounded-2xl p-16 text-center hover:border-[#d0ff57] hover:bg-white transition-all cursor-pointer bg-white/50">
                    <input
                      type="file"
                      id="image-upload"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                      data-testid="image-upload-input"
                    />
                    <label htmlFor="image-upload" className="cursor-pointer">
                      <ImageIcon className="w-16 h-16 mx-auto mb-4 text-gray-500" />
                      <p className="text-lg font-bold text-gray-700 mb-2">Upload Cover Image</p>
                      <p className="text-sm text-gray-500 font-medium">PNG, JPG up to 5MB</p>
                    </label>
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="title" className="text-lg font-bold">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter your post title..."
                  required
                  className="text-xl py-6 mt-2 font-semibold"
                  data-testid="post-title-input"
                />
              </div>
              <div>
                <Label htmlFor="content" className="text-lg font-bold">Content</Label>
                <Textarea
                  id="content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share your story..."
                  required
                  rows={20}
                  className="text-lg mt-2"
                  data-testid="post-content-input"
                />
              </div>
              <Button
                type="submit"
                className="w-full btn-primary py-6 text-lg"
                disabled={loading}
                data-testid="submit-post-btn"
              >
                {loading ? 'Publishing...' : isEdit ? 'Update Post' : 'Publish Post'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<BlogFeed />} />
          <Route path="/post/:id" element={<PostDetail />} />
          <Route path="/create" element={<CreatePost />} />
          <Route path="/edit/:id" element={<CreatePost />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;