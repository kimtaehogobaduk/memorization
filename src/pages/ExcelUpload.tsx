import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, Download, BookOpen, Brain, FileQuestion, Sparkles, HelpCircle } from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { mutateVocabularyData } from "@/services/offlineVocabularyService";
import { localStorageService } from "@/services/localStorageService";
import {
  parseCSVText,
  parseWorkbookSheets,
  type ParsedWordInput,
  type VocabType,
} from "@/lib/excelParser";
import { downloadStandardVocabularyTemplate } from "@/lib/excelDownload";

const ExcelUpload = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [vocabularyName, setVocabularyName] = useState("");
  const [vocabType, setVocabType] = useState<VocabType>("word");
  const [language, setLanguage] = useState("english");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);

  const downloadTemplate = async () => {
    try {
      await downloadStandardVocabularyTemplate();
      toast.success("단어장 Excel 템플릿이 다운로드되었습니다!");
    } catch {
      toast.error("Excel 템플릿 다운로드 중 오류가 발생했습니다.");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const ext = selectedFile.name.split('.').pop()?.toLowerCase();
      if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
        setFile(selectedFile);
      } else {
        toast.error("CSV 또는 Excel 파일(.xlsx, .xls, .csv)만 업로드 가능합니다.");
      }
    }
    e.target.value = "";
  };

  const decodeCsvFile = async (targetFile: File): Promise<string> => {
    const bytes = new Uint8Array(await targetFile.arrayBuffer());
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
      return new TextDecoder("utf-16le").decode(bytes);
    }
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      return new TextDecoder("utf-16be").decode(bytes);
    }
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("euc-kr").decode(bytes);
    }
  };

  const parseExcel = async (targetFile: File): Promise<ParsedWordInput[]> => {
    const buffer = await targetFile.arrayBuffer();
    const workbook = XLSX.read(new Uint8Array(buffer), { type: "array" });
    const sheets = workbook.SheetNames.map((sheetName) => {
      const worksheet = workbook.Sheets[sheetName];
      const rows = worksheet
        ? (XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false }) as unknown[][])
        : [];
      return { name: sheetName, rows };
    });
    return parseWorkbookSheets(sheets);
  };

  const handleUpload = async () => {
    if (!file || !vocabularyName.trim()) {
      toast.error("단어장 이름과 파일을 모두 입력해주세요.");
      return;
    }
    if ((vocabType === "quiz" || vocabType === "blank") && !subject.trim()) {
      toast.error("과목명을 입력해주세요.");
      return;
    }

    setLoading(true);

    try {
      let words: ParsedWordInput[] = [];
      const ext = file.name.split('.').pop()?.toLowerCase();

      if (ext === 'csv') {
        const text = await decodeCsvFile(file);
        words = parseCSVText(text);
      } else if (ext === 'xlsx' || ext === 'xls') {
        words = await parseExcel(file);
      }

      if (words.length === 0) {
        toast.error("올바른 형식의 단어 데이터가 없습니다. 템플릿을 확인해주세요.");
        setLoading(false);
        return;
      }

      const chapterMap = new Map<string, string>();
      const chapterList: Array<{ name: string; id: string }> = [];

      for (const w of words) {
        if (!chapterMap.has(w.chapterName)) {
          const chId = crypto.randomUUID();
          chapterMap.set(w.chapterName, chId);
          chapterList.push({ name: w.chapterName, id: chId });
        }
      }

      const finalDescription = vocabType !== "word" && subject.trim() ? `[과목: ${subject.trim()}]` : null;
      const finalLanguage = vocabType === "word" ? language : vocabType;

      if (user) {
        const vocabId = crypto.randomUUID();
        const vocabulary = {
          id: vocabId,
          user_id: user.id,
          name: vocabularyName.trim(),
          description: finalDescription,
          language: finalLanguage,
          is_public: false,
          share_code: "",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const vocabResult = await mutateVocabularyData(user.id, { table: "vocabularies", operation: "insert", payload: vocabulary });

        try {
          const chapterPayloads = chapterList.map((ch, idx) => ({
            id: ch.id,
            vocabulary_id: vocabId,
            name: ch.name,
            description: null,
            order_index: idx,
          }));
          for (let i = 0; i < chapterPayloads.length; i += 200) {
            await mutateVocabularyData(user.id, {
              table: "chapters",
              operation: "insert",
              payload: chapterPayloads.slice(i, i + 200),
            });
          }

          const wordsToInsert = words.map((w, index) => ({
            id: crypto.randomUUID(),
            vocabulary_id: vocabId,
            chapter_id: chapterMap.get(w.chapterName) || chapterList[0].id,
            word: w.word,
            meaning: w.meaning,
            example: w.example,
            synonyms: w.synonyms,
            antonyms: w.antonyms,
            derivatives: w.derivatives && w.derivatives.length > 0 ? w.derivatives : null,
            part_of_speech: w.part_of_speech,
            note: w.note,
            frequency: w.frequency,
            difficulty: w.difficulty,
            order_index: index,
          }));

          for (let i = 0; i < wordsToInsert.length; i += 500) {
            await mutateVocabularyData(user.id, {
              table: "words",
              operation: "insert",
              payload: wordsToInsert.slice(i, i + 500),
            });
          }
        } catch (insertError) {
          await mutateVocabularyData(user.id, {
            table: "vocabularies",
            operation: "delete",
            payload: {},
            match: { id: vocabId },
          }).catch(() => {});
          throw insertError;
        }

        toast.success(
          vocabResult.offline
            ? `기기에 저장했어요 (${chapterList.length}개 챕터, ${words.length}개 단어). 인터넷 연결 시 자동 동기화됩니다.`
            : `단어장이 생성되었습니다! (${chapterList.length}개 챕터, 총 ${words.length}개 단어)`,
        );
        navigate(`/vocabularies/${vocabId}`);
      } else {
        const vocab = localStorageService.saveVocabulary({
          name: vocabularyName.trim(),
          description: finalDescription,
          language: finalLanguage,
        });

        try {
          const localChapterMap = new Map<string, string>();
          const localChaptersToSave = chapterList.map((ch, idx) => {
            const localChId = `local_ch_${crypto.randomUUID()}`;
            localChapterMap.set(ch.name, localChId);
            return {
              id: localChId,
              vocabulary_id: vocab.id,
              name: ch.name,
              description: null,
              order_index: idx,
            };
          });
          localStorageService.saveChapters(localChaptersToSave);

          const wordsToInsert = words.map((w, index) => ({
            vocabulary_id: vocab.id,
            chapter_id: localChapterMap.get(w.chapterName) || localChaptersToSave[0]?.id || null,
            word: w.word,
            meaning: w.meaning,
            example: w.example,
            note: w.note,
            part_of_speech: w.part_of_speech,
            pronunciation: w.pronunciation,
            synonyms: w.synonyms,
            antonyms: w.antonyms,
            frequency: w.frequency,
            difficulty: w.difficulty,
            derivatives: w.derivatives,
            order_index: index,
          }));

          localStorageService.saveWords(wordsToInsert);
          toast.success(`단어장이 생성되었습니다! (${localChaptersToSave.length}개 챕터, 총 ${words.length}개 단어)`);
          navigate(`/vocabularies/${vocab.id}`);
        } catch (localErr) {
          localStorageService.deleteVocabulary(vocab.id);
          throw localErr;
        }
      }
    } catch (error) {
      console.error("Error uploading excel file:", error);
      toast.error("엑셀 파일 처리 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <Header title="Excel 업로드" showBack />
      
      <div className="max-w-screen-xl mx-auto px-4 py-6 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              단어장 Excel 템플릿 다운로드
            </CardTitle>
            <CardDescription>
              챕터 자동 상속(빈칸 시 위 챕터 유지), 예문, 발음, 유의어, 반의어, 파생어까지 완벽 지원하는 템플릿을 다운로드하세요.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={downloadTemplate} variant="outline" className="w-full">
              <Download className="w-4 h-4 mr-2" />
              단어장 Excel 템플릿 다운로드 (.xlsx)
            </Button>
          </CardContent>
        </Card>

        {/* Detailed Excel Writing Guide Card */}
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <HelpCircle className="w-5 h-5 text-primary" />
              Excel 파일 작성 가이드 (필수 및 선택 항목 안내)
            </CardTitle>
            <CardDescription>
              아래 안내에 따라 엑셀 표를 작성하시면 오류 없이 완벽하게 단어장이 생성됩니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 rounded-lg bg-background p-4 border border-border">
                <h4 className="font-semibold text-primary">필수 항목 (반드시 입력)</h4>
                <ul className="space-y-1.5 text-muted-foreground text-xs">
                  <li>• <strong className="text-foreground">단어 (2번째 열)</strong>: 암기할 단어 또는 질문</li>
                  <li>• <strong className="text-foreground">뜻 (3번째 열)</strong>: 단어의 뜻 또는 정답</li>
                </ul>
              </div>

              <div className="space-y-2 rounded-lg bg-background p-4 border border-border">
                <h4 className="font-semibold text-primary">선택 항목 (자유롭게 입력)</h4>
                <ul className="space-y-1.5 text-muted-foreground text-xs">
                  <li>• <strong className="text-foreground">챕터 (1번째 열)</strong>: 단원이 바뀔 때만 입력 (아래 빈칸은 위 챕터로 자동 상속됨)</li>
                  <li>• <strong className="text-foreground">예문, 발음, 유의어, 반의어, 품사, 메모</strong>: 추가 학습용 텍스트</li>
                  <li>• <strong className="text-foreground">파생어</strong>: 형식 예시 <code>help:돕다, helpful:도움이 되는</code></li>
                  <li>• <strong className="text-foreground">빈도 / 난이도</strong>: 1부터 5 사이의 숫자</li>
                </ul>
              </div>
            </div>

            <div className="rounded-lg bg-background p-4 border border-border space-y-2">
              <h4 className="font-semibold text-primary">챕터 자동 상속 및 멀티 시트(Sheet) 규칙</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                1번 행(첫 단어)에 챕터를 <strong>"Chapter 1"</strong>로 적고, 2번~10번 단어의 챕터 칸을 <strong>비워두면(빈칸)</strong> 단어 1~10은 모두 <strong>"Chapter 1"</strong>에 속하게 됩니다. 11번 단어에 <strong>"Chapter 2"</strong>라고 적으면 이후 비어있는 단어들은 다시 "Chapter 2"로 묶입니다. 또한 <strong>여러 시트(Sheet)</strong>가 있는 엑셀 파일도 모든 시트를 한 번에 읽어오며, 챕터 열이 비어 있으면 시트 이름으로 자동 구분됩니다.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>단어장 설정</CardTitle>
            <CardDescription>단어장 종류 및 분류를 선택하세요</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="vocab-name">단어장 이름</Label>
              <Input
                id="vocab-name"
                value={vocabularyName}
                onChange={(e) => setVocabularyName(e.target.value)}
                placeholder="예: 2026 수능 완벽 대비 단어장"
              />
            </div>

            <div className="space-y-2">
              <Label>단어장 종류</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant={vocabType === "word" ? "default" : "outline"}
                  onClick={() => setVocabType("word")}
                  className="flex items-center gap-1.5"
                >
                  <BookOpen className="w-4 h-4" />
                  단어형
                </Button>
                <Button
                  type="button"
                  variant={vocabType === "quiz" ? "default" : "outline"}
                  onClick={() => setVocabType("quiz")}
                  className="flex items-center gap-1.5"
                >
                  <Brain className="w-4 h-4" />
                  퀴즈형
                </Button>
                <Button
                  type="button"
                  variant={vocabType === "blank" ? "default" : "outline"}
                  onClick={() => setVocabType("blank")}
                  className="flex items-center gap-1.5"
                >
                  <FileQuestion className="w-4 h-4" />
                  빈칸형
                </Button>
              </div>
            </div>

            {vocabType === "word" ? (
              <div className="space-y-2">
                <Label htmlFor="language">언어 선택</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="english">영어</SelectItem>
                    <SelectItem value="chinese">중국어</SelectItem>
                    <SelectItem value="japanese">일본어</SelectItem>
                    <SelectItem value="korean">한국어</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="subject">과목 입력</Label>
                <Input
                  id="subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="예: 한국사, 과학, 수능 국어, 프로그래밍 등"
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>파일 업로드</CardTitle>
            <CardDescription>작성한 Excel 또는 CSV 파일을 업로드하세요</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>파일 선택 (.xlsx, .xls, .csv)</Label>
              <label className="block">
                <div className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:bg-muted/50 transition-colors">
                  {file ? (
                    <div>
                      <Upload className="w-8 h-8 mx-auto mb-2 text-primary" />
                      <p className="font-medium">{file.name}</p>
                      <p className="text-sm text-muted-foreground mt-1">다른 파일을 선택하려면 클릭하세요</p>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="font-medium">파일을 선택하세요</p>
                      <p className="text-sm text-muted-foreground mt-1">Excel (.xlsx, .xls) 또는 CSV (.csv)</p>
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <Button
              onClick={handleUpload}
              disabled={!file || !vocabularyName.trim() || loading}
              className="w-full"
              size="lg"
            >
              {loading ? "처리 및 업로드 중..." : "단어장 생성하기"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ExcelUpload;
