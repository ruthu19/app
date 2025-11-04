import { useState, useEffect } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { PenSquare, LogOut, User, MessageSquare, Calendar, Edit, Trash2 } from 'lucide-react';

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
    if (token && username) {
      setUser({ username });
    }
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/posts`);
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
      
      setUser({ username: response.data.username });
      setShowAuthModal(false);
      setAuthForm({ username: '', email: '', password: '' });
      toast.success(`Successfully ${authMode === 'login' ? 'logged in' : 'registered'}!`);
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
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="min-h-screen" data-testid="blog-feed">
      {/* Hero Header */}
      <div className="hero-gradient">
        <nav className="container mx-auto px-4 py-6 flex justify-between items-center">
          <h1 className="logo-text" data-testid="app-title">BlogSphere</h1>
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
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm">
                  <User className="w-4 h-4" />
                  <span className="text-sm font-medium" data-testid="username-display">{user.username}</span>
                </div>
                <Button
                  onClick={handleLogout}
                  variant="ghost"
                  className="text-gray-700 hover:text-gray-900"
                  data-testid="logout-btn"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <Button onClick={() => setShowAuthModal(true)} className="btn-primary" data-testid="login-register-btn">
                Login / Register
              </Button>
            )}
          </div>
        </nav>
        
        <div className="container mx-auto px-4 py-20 text-center">
          <h2 className="hero-title" data-testid="hero-title">
            Stories Worth Reading
          </h2>
          <p className="hero-subtitle" data-testid="hero-subtitle">
            Discover perspectives, insights, and ideas from writers around the world
          </p>
        </div>
      </div>

      {/* Posts Grid */}
      <div className="container mx-auto px-4 py-16">
        {loading ? (
          <div className="text-center py-20">
            <div className="loading-spinner" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20" data-testid="no-posts-message">
            <PenSquare className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-xl text-gray-500">No posts yet. Be the first to write!</p>
          </div>
        ) : (
          <div className="posts-grid">
            {posts.map((post) => (
              <Card
                key={post.id}
                className="post-card"
                onClick={() => navigate(`/post/${post.id}`)}
                data-testid={`post-card-${post.id}`}
              >
                <CardHeader>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                    <User className="w-4 h-4" />
                    <span data-testid={`post-author-${post.id}`}>{post.author_name}</span>
                    <span>•</span>
                    <Calendar className="w-4 h-4" />
                    <span data-testid={`post-date-${post.id}`}>{formatDate(post.created_at)}</span>
                  </div>
                  <CardTitle className="post-title" data-testid={`post-title-${post.id}`}>{post.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="post-excerpt" data-testid={`post-content-${post.id}`}>
                    {post.content.substring(0, 200)}{post.content.length > 200 ? '...' : ''}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Auth Modal */}
      <Dialog open={showAuthModal} onOpenChange={setShowAuthModal}>
        <DialogContent data-testid="auth-modal">
          <DialogHeader>
            <DialogTitle data-testid="auth-modal-title">{authMode === 'login' ? 'Welcome Back' : 'Join BlogSphere'}</DialogTitle>
            <DialogDescription>
              {authMode === 'login' ? 'Login to your account' : 'Create your account to start writing'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <Label htmlFor="username">Username</Label>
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
              <Label htmlFor="email">Email</Label>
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
              <Label htmlFor="password">Password</Label>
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
                className="text-blue-600 hover:underline"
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
      const response = await axios.get(`${API}/posts/${id}`);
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

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (!post) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50" data-testid="post-detail">
      <nav className="bg-white/80 backdrop-blur-sm border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <Button onClick={() => navigate('/')} variant="ghost" data-testid="back-to-home-btn">
            ← Back to Home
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

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <article className="post-detail-card">
          <h1 className="post-detail-title" data-testid="post-detail-title">{post.title}</h1>
          <div className="flex items-center gap-4 text-gray-600 mb-8">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5" />
              <span data-testid="post-detail-author">{post.author_name}</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              <span data-testid="post-detail-date">{formatDate(post.created_at)}</span>
            </div>
          </div>
          <div className="post-detail-content" data-testid="post-detail-content">
            {post.content}
          </div>
        </article>

        {/* Comments Section */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold mb-6 flex items-center gap-2" data-testid="comments-title">
            <MessageSquare className="w-6 h-6" />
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
              <p className="text-center text-gray-500 py-8" data-testid="no-comments-message">No comments yet. Be the first to comment!</p>
            ) : (
              comments.map((comment) => (
                <Card key={comment.id} className="comment-card" data-testid={`comment-${comment.id}`}>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <User className="w-4 h-4" />
                        <span className="font-medium" data-testid={`comment-author-${comment.id}`}>{comment.author_name}</span>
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
    } catch (error) {
      toast.error('Failed to fetch post');
      navigate('/');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await axios.put(
          `${API}/posts/${id}`,
          { title, content },
          { headers: getAuthHeader() }
        );
        toast.success('Post updated!');
      } else {
        const response = await axios.post(
          `${API}/posts`,
          { title, content },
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50" data-testid="create-post-page">
      <nav className="bg-white/80 backdrop-blur-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <Button onClick={() => navigate('/')} variant="ghost" data-testid="cancel-btn">
            ← Cancel
          </Button>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <Card className="post-detail-card">
          <CardHeader>
            <CardTitle className="text-3xl" data-testid="create-post-title">{isEdit ? 'Edit Post' : 'Create New Post'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <Label htmlFor="title" className="text-lg">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter your post title..."
                  required
                  className="text-xl py-6 mt-2"
                  data-testid="post-title-input"
                />
              </div>
              <div>
                <Label htmlFor="content" className="text-lg">Content</Label>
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