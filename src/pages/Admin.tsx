import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Users, 
  BookOpen, 
  UsersRound, 
  TrendingUp, 
  Shield,
  Trash2,
  Search,
  Eye,
  Activity,
  BarChart3,
  Clock,
  Monitor,
  User as UserIcon,
  Link2
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { AdminUser } from "@/services/api";
import {
  formatKstTimestamp,
  getAdminSiteViews,
  getVocabViewStats,
  type AdminSiteViewsSummary,
  type VocabViewStats,
} from "@/services/analyticsApi";
import { toast } from "sonner";
import { motion } from "framer-motion";

type AppRole = "admin" | "elder" | "user";

interface StatsData {
  totalUsers: number;
  totalVocabularies: number;
  totalWords: number;
  totalGroups: number;
  publicVocabularies: number;
  publicGroups: number;
}

interface VocabularyData {
  id: string;
  name: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
  user_id: string;
  word_count?: number;
  linkShareEnabled?: boolean;
  shareToken?: string;
}

interface GroupData {
  id: string;
  name: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
  owner_id: string;
  member_count?: number;
}

const Admin = () => {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();
  
  const [stats, setStats] = useState<StatsData>({
    totalUsers: 0,
    totalVocabularies: 0,
    totalWords: 0,
    totalGroups: 0,
    publicVocabularies: 0,
    publicGroups: 0,
  });
  
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [vocabularies, setVocabularies] = useState<VocabularyData[]>([]);
  const [groups, setGroups] = useState<GroupData[]>([]);
  
  const [userSearch, setUserSearch] = useState("");
  const [vocabSearch, setVocabSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  
  const [statsLoading, setStatsLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [siteViews, setSiteViews] = useState<AdminSiteViewsSummary | null>(null);
  const [viewDetailVocab, setViewDetailVocab] = useState<VocabularyData | null>(null);
  const [viewDetailStats, setViewDetailStats] = useState<VocabViewStats | null>(null);
  const [viewDetailLoading, setViewDetailLoading] = useState(false);

  useEffect(() => {
    // 로그인 안 되어 있으면 로그인 페이지로만 보냄
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);


  useEffect(() => {
    if (user && isAdmin) {
      loadStats();
      loadUsers();
      loadVocabularies();
      loadGroups();
    }
  }, [user, isAdmin]);

  const loadStats = async () => {
    try {
      setStatsLoading(true);
      
      const [usersResult, vocabsResult, wordsResult, groupsResult, siteViewsData] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("vocabularies").select("id, is_public", { count: "exact" }),
        supabase.from("words").select("id", { count: "exact", head: true }),
        supabase.from("groups").select("id, is_public", { count: "exact" }),
        getAdminSiteViews().catch(() => null),
      ]);

      const publicVocabs = vocabsResult.data?.filter(v => v.is_public).length || 0;
      const publicGroups = groupsResult.data?.filter(g => g.is_public).length || 0;

      if (siteViewsData) {
        setSiteViews(siteViewsData);
      }

      setStats({
        totalUsers: usersResult.count || 0,
        totalVocabularies: vocabsResult.count || 0,
        totalWords: wordsResult.count || 0,
        totalGroups: groupsResult.count || 0,
        publicVocabularies: publicVocabs,
        publicGroups: publicGroups,
      });
    } catch (error) {
      console.error("Error loading stats:", error);
      toast.error("통계 로딩 실패");
    } finally {
      setStatsLoading(false);
    }
  };

  const handleOpenVocabViewDetails = async (vocab: VocabularyData) => {
    setViewDetailVocab(vocab);
    setViewDetailStats(null);
    setViewDetailLoading(true);
    try {
      const data = await getVocabViewStats(vocab.id);
      setViewDetailStats(data);
    } catch {
      toast.error("조회 상세 정보를 불러오지 못했습니다.");
    } finally {
      setViewDetailLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      setUsersLoading(true);
      setUsersError(null);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { toast.error("인증 세션이 만료되었습니다."); return; }
      const { data, error } = await supabase.functions.invoke("admin-users", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setUsers((data as { users: AdminUser[] }).users || []);
    } catch (error) {
      console.error("Error loading users:", error);
      const msg = error instanceof Error ? error.message : "사용자 목록을 불러오는 중 오류가 발생했습니다.";
      setUsersError(msg);
      toast.error("사용자 목록 로딩 실패");
    } finally {
      setUsersLoading(false);
    }
  };

  const loadVocabularies = async () => {
    try {
      const { data, error } = await supabase
        .from("vocabularies")
        .select("id, name, description, is_public, created_at, user_id")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;

      // Get word counts for each vocabulary
      const vocabsWithCounts = await Promise.all(
        (data || []).map(async (vocab) => {
          const { count } = await supabase
            .from("words")
            .select("id", { count: "exact", head: true })
            .eq("vocabulary_id", vocab.id);
          
          return {
            ...vocab,
            word_count: count || 0,
          };
        })
      );

      setVocabularies(vocabsWithCounts);
    } catch (error) {
      console.error("Error loading vocabularies:", error);
      toast.error("단어장 목록 로딩 실패");
    }
  };

  const loadGroups = async () => {
    try {
      const { data, error } = await supabase
        .from("groups")
        .select("id, name, description, is_public, created_at, owner_id")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;

      // Get member counts for each group
      const groupsWithCounts = await Promise.all(
        (data || []).map(async (group) => {
          const { count } = await supabase
            .from("group_members")
            .select("id", { count: "exact", head: true })
            .eq("group_id", group.id);
          
          return {
            ...group,
            member_count: count || 0,
          };
        })
      );

      setGroups(groupsWithCounts);
    } catch (error) {
      console.error("Error loading groups:", error);
      toast.error("그룹 목록 로딩 실패");
    }
  };

  const handleDeleteVocabulary = async (vocabId: string) => {
    if (!confirm("정말 이 단어장을 삭제하시겠습니까?")) return;

    try {
      const { error } = await supabase
        .from("vocabularies")
        .delete()
        .eq("id", vocabId);

      if (error) throw error;

      toast.success("단어장이 삭제되었습니다.");
      loadVocabularies();
      loadStats();
    } catch (error) {
      console.error("Error deleting vocabulary:", error);
      toast.error("단어장 삭제 실패");
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!confirm("정말 이 그룹을 삭제하시겠습니까?")) return;

    try {
      const { error } = await supabase
        .from("groups")
        .delete()
        .eq("id", groupId);

      if (error) throw error;

      toast.success("그룹이 삭제되었습니다.");
      loadGroups();
      loadStats();
    } catch (error) {
      console.error("Error deleting group:", error);
      toast.error("그룹 삭제 실패");
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!confirm(`정말 "${userName}" 사용자를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.`)) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("인증 세션이 만료되었습니다.");
        return;
      }

      const { data, error } = await supabase.functions.invoke("delete-user", {
        body: { userId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      toast.success("사용자가 삭제되었습니다.");
      loadUsers();
      loadStats();
    } catch (error) {
      console.error("Error deleting user:", error);
      toast.error(error instanceof Error ? error.message : "사용자 삭제 실패");
    }
  };

  const handleChangeRole = async (userId: string, newRole: AppRole) => {
    try {
      // First, delete existing role
      await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId);

      // Then insert the new role
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: userId, role: newRole });

      if (error) throw error;

      toast.success(`역할이 ${getRoleName(newRole)}(으)로 변경되었습니다.`);
      loadUsers();
    } catch (error) {
      console.error("Error changing role:", error);
      toast.error("역할 변경 실패");
    }
  };

  const getRoleName = (role: AppRole): string => {
    switch (role) {
      case "admin": return "관리자";
      case "elder": return "장로";
      case "user": return "사용자";
      default: return "사용자";
    }
  };

  const getRoleBadgeVariant = (role: AppRole): "default" | "secondary" | "outline" => {
    switch (role) {
      case "admin": return "default";
      case "elder": return "secondary";
      default: return "outline";
    }
  };

  const filteredUsers = users.filter(u =>
    u.profile?.full_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.profile?.username?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.id.toLowerCase().includes(userSearch.toLowerCase())
  );

  const mergedVocabs: VocabularyData[] = (() => {
    const linkMap = new Map((siteViews?.linkSharedVocabs || []).map((item) => [item.vocabId, item]));
    const base = vocabularies.map((v) => {
      const linkInfo = linkMap.get(v.id);
      return {
        ...v,
        linkShareEnabled: Boolean(linkInfo?.enabled),
        shareToken: linkInfo?.token,
      };
    });
    const existingIds = new Set(base.map((v) => v.id));
    for (const linkInfo of siteViews?.linkSharedVocabs || []) {
      if (!existingIds.has(linkInfo.vocabId) && (linkInfo.enabled || linkInfo.viewCount > 0)) {
        base.push({
          id: linkInfo.vocabId,
          name: linkInfo.name,
          description: linkInfo.description,
          is_public: linkInfo.isPublic,
          created_at: linkInfo.createdAt,
          user_id: linkInfo.ownerId,
          word_count: linkInfo.wordCount,
          linkShareEnabled: linkInfo.enabled,
          shareToken: linkInfo.token,
        });
      }
    }
    return base;
  })();

  const filteredVocabs = mergedVocabs.filter(v =>
    v.name.toLowerCase().includes(vocabSearch.toLowerCase()) ||
    v.description?.toLowerCase().includes(vocabSearch.toLowerCase())
  );

  const filteredGroups = groups.filter(g =>
    g.name.toLowerCase().includes(groupSearch.toLowerCase()) ||
    g.description?.toLowerCase().includes(groupSearch.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">로딩 중...</div>
      </div>
    );
  }

  if (!loading && user && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center text-destructive">관리자 권한이 필요한 페이지입니다.</div>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-background pb-20">
      <Header title="관리자 대시보드" />
      
      <div className="max-w-screen-xl mx-auto px-4 py-6">
        {/* Stats Overview */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Shield className="w-6 h-6 text-primary" />
              전체 통계
            </h2>
            <img 
              src={new URL('@/assets/junsuk-23.png', import.meta.url).href} 
              alt="Admin Junsuk" 
              className="w-20 h-20"
            />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                icon: TrendingUp,
                label: `오늘 사이트 조회수 (${siteViews?.todayDateKst || "KST"})`,
                value: `${siteViews?.todayCount ?? 0}회`,
                sub: siteViews ? `어제(${siteViews.yesterdayDateKst}): ${siteViews.yesterdayCount}회` : "계정·기기당 1일 1회",
                color: "text-emerald-500",
              },
              { icon: Users, label: "전체 사용자", value: stats.totalUsers, color: "text-primary" },
              { icon: BookOpen, label: "전체 단어장", value: stats.totalVocabularies, color: "text-success" },
              { icon: Activity, label: "전체 단어", value: stats.totalWords, color: "text-warning" },
              { icon: UsersRound, label: "전체 그룹", value: stats.totalGroups, color: "text-accent" },
              { icon: BookOpen, label: "공유 단어장", value: stats.publicVocabularies, color: "text-blue-500" },
              { icon: UsersRound, label: "공개 그룹", value: stats.publicGroups, color: "text-purple-500" },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="bg-gradient-card">
                  <CardContent className="p-4">
                    <stat.icon className={`w-6 h-6 mb-2 ${stat.color}`} />
                    <p className="text-xs text-muted-foreground mb-1">{stat.label}</p>
                    <p className="text-xl font-bold">{statsLoading ? "..." : stat.value}</p>
                    {"sub" in stat && stat.sub && (
                      <p className="text-[11px] text-muted-foreground mt-1">{stat.sub}</p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Management Tabs */}
        <Tabs defaultValue="users" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="users">
              <Users className="w-4 h-4 mr-2" />
              사용자
            </TabsTrigger>
            <TabsTrigger value="vocabularies">
              <BookOpen className="w-4 h-4 mr-2" />
              단어장
            </TabsTrigger>
            <TabsTrigger value="groups">
              <UsersRound className="w-4 h-4 mr-2" />
              그룹
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>사용자 관리</CardTitle>
                <CardDescription>전체 사용자 목록 및 역할 관리</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="사용자 검색..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {usersLoading && (
                      <p className="text-center text-muted-foreground py-8">사용자 목록 로딩 중...</p>
                    )}
                    {!usersLoading && usersError && (
                      <div className="text-center py-8 space-y-2">
                        <p className="text-sm text-destructive">{usersError}</p>
                      </div>
                    )}
                    {!usersLoading && !usersError && filteredUsers.map((u) => (
                      <Card key={u.id}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">
                                {u.profile?.full_name || u.profile?.username || "이름 없음"}
                                {u.profile?.username && u.profile?.full_name && (
                                  <span className="text-sm font-normal text-muted-foreground ml-1">@{u.profile.username}</span>
                                )}
                              </p>
                              <p className="text-sm text-muted-foreground truncate">
                                {u.email || "이메일 없음"}
                              </p>
                              <p className="text-xs text-muted-foreground font-mono mt-0.5 select-all">
                                {u.id}
                              </p>
                              <div className="flex gap-3 mt-1">
                                <p className="text-xs text-muted-foreground">
                                  가입일: {new Date(u.created_at).toLocaleDateString("ko-KR")}
                                </p>
                                {u.last_sign_in_at && (
                                  <p className="text-xs text-muted-foreground">
                                    최근 로그인: {new Date(u.last_sign_in_at).toLocaleDateString("ko-KR")}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Select
                                value={u.role || "user"}
                                onValueChange={(value) => handleChangeRole(u.id, value as AppRole)}
                              >
                                <SelectTrigger className="w-24">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="admin">관리자</SelectItem>
                                  <SelectItem value="elder">장로</SelectItem>
                                  <SelectItem value="user">사용자</SelectItem>
                                </SelectContent>
                              </Select>
                              {u.id !== user?.id && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => handleDeleteUser(
                                    u.id, 
                                    u.profile?.full_name || u.profile?.username || "이름 없음"
                                  )}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    {!usersLoading && !usersError && filteredUsers.length === 0 && (
                      <p className="text-center text-muted-foreground py-8">
                        사용자가 없습니다.
                      </p>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="vocabularies" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>단어장 관리</CardTitle>
                <CardDescription>전체 단어장 목록 및 관리</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="단어장 검색..."
                    value={vocabSearch}
                    onChange={(e) => setVocabSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {filteredVocabs.map((v) => {
                      const viewCount = siteViews?.vocabViewsById?.[v.id] ?? 0;
                      const isShared = v.is_public || v.linkShareEnabled || viewCount > 0;
                      return (
                      <Card key={v.id}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <p className="font-medium truncate">{v.name}</p>
                                {v.is_public && (
                                  <Badge variant="outline" className="text-xs">공개</Badge>
                                )}
                                {v.linkShareEnabled && !v.is_public && (
                                  <Badge variant="secondary" className="text-xs inline-flex items-center gap-1">
                                    <Link2 className="w-3 h-3" />링크 공유
                                  </Badge>
                                )}
                              </div>
                              {v.description && (
                                <p className="text-sm text-muted-foreground line-clamp-2">
                                  {v.description}
                                </p>
                              )}
                              <div className="flex items-center gap-4 mt-2 flex-wrap">
                                <p className="text-xs text-muted-foreground">
                                  단어: {v.word_count}개
                                </p>
                                {isShared && (
                                  <p className="text-xs font-medium text-primary">
                                    조회수: {viewCount}회
                                  </p>
                                )}
                                <p className="text-xs text-muted-foreground">
                                  생성일: {new Date(v.created_at).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              {isShared && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenVocabViewDetails(v)}
                                  title="조회수 상세"
                                >
                                  <BarChart3 className="w-4 h-4" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => navigate(v.shareToken ? `/vocabularies/${v.id}?shareToken=${encodeURIComponent(v.shareToken)}` : `/vocabularies/${v.id}`)}
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDeleteVocabulary(v.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      );
                    })}
                    {filteredVocabs.length === 0 && (
                      <p className="text-center text-muted-foreground py-8">
                        단어장이 없습니다.
                      </p>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="groups" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>그룹 관리</CardTitle>
                <CardDescription>전체 그룹 목록 및 관리</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="그룹 검색..."
                    value={groupSearch}
                    onChange={(e) => setGroupSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {filteredGroups.map((g) => (
                      <Card key={g.id}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="font-medium truncate">{g.name}</p>
                                {g.is_public && (
                                  <Badge variant="outline" className="text-xs">공개</Badge>
                                )}
                              </div>
                              {g.description && (
                                <p className="text-sm text-muted-foreground line-clamp-2">
                                  {g.description}
                                </p>
                              )}
                              <div className="flex items-center gap-4 mt-2">
                                <p className="text-xs text-muted-foreground">
                                  멤버: {g.member_count}명
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  생성일: {new Date(g.created_at).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => navigate(`/groups/${g.id}`)}
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDeleteGroup(g.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    {filteredGroups.length === 0 && (
                      <p className="text-center text-muted-foreground py-8">
                        그룹이 없습니다.
                      </p>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <Dialog open={!!viewDetailVocab} onOpenChange={(open) => { if (!open) setViewDetailVocab(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewDetailVocab?.name} 조회 상세</DialogTitle>
            <DialogDescription>
              같은 계정·기기 기준 1회 집계되며, 조회수 10 미만일 때 방문자 상세가 표시됩니다.
            </DialogDescription>
          </DialogHeader>
          {viewDetailLoading ? (
            <p className="text-sm text-muted-foreground py-4 text-center">불러오는 중...</p>
          ) : viewDetailStats ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm">
                <span className="font-medium">총 조회수</span>
                <span className="font-bold text-primary">{viewDetailStats.viewCount}회</span>
              </div>
              {viewDetailStats.showVisitorDetails ? (
                viewDetailStats.visitors.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    아직 방문 기록이 없습니다.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {viewDetailStats.visitors.map((visitor, idx) => (
                      <div key={`${visitor.firstViewedAt}-${idx}`} className="rounded-md border p-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-medium inline-flex items-center gap-1">
                            <UserIcon className="w-3.5 h-3.5 text-muted-foreground" />
                            {visitor.displayName}
                            {visitor.email && (
                              <span className="text-muted-foreground font-normal">({visitor.email})</span>
                            )}
                          </span>
                          {visitor.isNameHidden && (
                            <Badge variant="secondary" className="text-[10px]">
                              이름 비공개 설정 사용자
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-muted-foreground flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <Monitor className="w-3.5 h-3.5" />
                            {visitor.deviceName}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatKstTimestamp(visitor.firstViewedAt)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <p className="text-xs text-muted-foreground py-2">
                  조회수가 10회 이상이므로 방문자 상세 기록은 표시되지 않습니다.
                </p>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <BottomNav />
    </div>
  );
};

export default Admin;
