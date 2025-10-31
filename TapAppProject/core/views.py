# core/views.py

from django.shortcuts import render
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Post, Comment, Like, Follow
from .serializers import PostSerializer, CommentSerializer, UserSerializer
from django.contrib.auth.models import User

# --- Frontend View ---
def index_view(request):
    """Renders the main single-page application template."""
    return render(request, 'index.html')

# --- API ViewSets ---
class PostViewSet(viewsets.ModelViewSet):
    queryset = Post.objects.all()
    serializer_class = PostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        # Prefetch related data to avoid N+1 queries
        return Post.objects.select_related('author__profile').prefetch_related('comments', 'likes').all()

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def toggle_like(self, request, pk=None):
        post = self.get_object()
        user = request.user
        
        try:
            like = Like.objects.get(post=post, user=user)
            like.delete()
            is_liked = False
            message = 'Post unliked.'
        except Like.DoesNotExist:
            Like.objects.create(post=post, user=user)
            is_liked = True
            message = 'Post liked.'

        return Response({
            'detail': message, 
            'is_liked': is_liked,
            'like_count': post.likes.count(),
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def add_comment(self, request, pk=None):
        post = self.get_object()
        serializer = CommentSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(post=post, user=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class UserProfileViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['get'])
    def me(self, request):
        user = request.user
        if not user.is_authenticated:
            return Response({'detail': "Not logged in."}, status=status.HTTP_401_UNAUTHORIZED)
            
        serializer = UserSerializer(user, context={'request': request})
        
        data = serializer.data
        data['post_count'] = user.posts.count()
        data['follower_count'] = user.followers.count()
        data['following_count'] = user.following.count()
        
        return Response(data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def toggle_follow(self, request, pk=None):
        followed_user = self.get_object()
        follower_user = request.user

        if follower_user == followed_user:
            return Response({'detail': "You cannot follow yourself."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            follow = Follow.objects.get(follower=follower_user, followed=followed_user)
            follow.delete()
            is_followed = False
            message = 'User unfollowed.'
        except Follow.DoesNotExist:
            Follow.objects.create(follower=follower_user, followed=followed_user)
            is_followed = True
            message = 'User followed.'

        return Response({
            'detail': message, 
            'is_followed': is_followed,
            'follower_count': followed_user.followers.count(),
        }, status=status.HTTP_200_OK)