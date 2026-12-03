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

type VocabType = "word" | "quiz" | "blank";

interface ParsedWordInput {
  chapterName: string;
  word: string;
  meaning: string;
  example: string | null;
  pronunciation: string | null;
  synonyms: string | null;
  antonyms: string | null;
  derivatives: any | null;
  part_of_speech: string | null;
  note: string | null;
  frequency: number;
  difficulty: number;
}

const ExcelUpload = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [vocabularyName, setVocabularyName] = useState("");
  const [vocabType, setVocabType] = useState<VocabType>("word");
  const [language, setLanguage] = useState("english");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);

  const downloadTemplate = () => {
    const rows = [
      ["챕터", "단어", "뜻", "예문", "발음", "유의어", "반의어", "파생어", "품사", "메모", "빈도", "난이도"],
      ["Chapter 1", "hello", "안녕", "Hello world!", "həˈloʊ", "hi,greet", "goodbye", "help:돕다, helpful:도움이 되는", "noun", "기본 인사", 4, 1],
      ["", "apple", "사과", "I ate an apple.", "ˈæp.əl", "fruit", "-", "apples:사과들", "noun", "과일 단어", 3, 2],
      ["Chapter 2", "comprehensive", "종합적인", "A comprehensive study.", "ˌkɑːm.prɪˈhen.sɪv", "thorough,extensive", "limited", "comprehend:이해하다", "adjective", "중요 토익 단어", 5, 4],
      ["", "ambiguous", "모호한", "An ambiguous answer.", "æmˈbɪɡ.ju.us", "vague,unclear", "clear", "ambiguity:모호함", "adjective", "", 3, 3],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [
      { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 28 }, { wch: 15 },
      { wch: 16 }, { wch: 14 }, { wch: 22 }, { wch: 10 }, { wch: 16 }, { wch: 6 }, { wch: 6 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "단어장");
    XLSX.writeFile(wb, "단어장_템플릿.xlsx");
    toast.success("단어장 Excel 템플릿이 다운로드되었습니다!");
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
  };

  const parseWorkbookOrCsvData = (rows: any[][]): ParsedWordInput[] => {
    if (rows.length < 2) return [];

    let hasHeader = false;
    let headers: string[] = [];
    if (rows.length > 0 && rows[0]) {
      headers = rows[0].map(h => String(h || "").trim().toLowerCase());
      hasHeader = headers.some(h => h.includes("단어") || h.includes("word") || h.includes("뜻") || h.includes("meaning") || h.includes("챕터") || h.includes("chapter"));
    }

    const colMap = {
      chapter: 0,
      word: 1,
      meaning: 2,
      example: 3,
      pronunciation: 4,
      synonyms: 5,
      antonyms: 6,
      derivatives: 7,
      partOfSpeech: 8,
      note: 9,
      frequency: 10,
      difficulty: 11,
    };

    if (hasHeader) {
      headers.forEach((h, idx) => {
        if (h.includes("챕터") || h.includes("chapter") || h.includes("단원")) colMap.chapter = idx;
        else if (h.includes("단어") || h.includes("word") || h.includes("질문") || h.includes("항목")) colMap.word = idx;
        else if (h.includes("뜻") || h.includes("meaning") || h.includes("정답") || h.includes("풀이")) colMap.meaning = idx;
        else if (h.includes("예문") || h.includes("example") || h.includes("문장")) colMap.example = idx;
        else if (h.includes("발음") || h.includes("pronunciation")) colMap.pronunciation = idx;
        else if (h.includes("유의어") || h.includes("synonym")) colMap.synonyms = idx;
        else if (h.includes("반의어") || h.includes("antonym")) colMap.antonyms = idx;
        else if (h.includes("파생어") || h.includes("derivative")) colMap.derivatives = idx;
        else if (h.includes("품사") || h.includes("part")) colMap.partOfSpeech = idx;
        else if (h.includes("메모") || h.includes("note") || h.includes("설명")) colMap.note = idx;
        else if (h.includes("빈도") || h.includes("frequency")) colMap.frequency = idx;
        else if (h.includes("난이도") || h.includes("difficulty")) colMap.difficulty = idx;
      });
    }

    const startIndex = hasHeader ? 1 : 0;
    const parsedWords: ParsedWordInput[] = [];
    let currentChapter = "Chapter 1";

    for (let i = startIndex; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;

      const rawChapter = row[colMap.chapter] !== undefined && row[colMap.chapter] !== null ? String(row[colMap.chapter]).trim() : "";
      const wordText = row[colMap.word] !== undefined && row[colMap.word] !== null ? String(row[colMap.word]).trim() : "";
      const meaningText = row[colMap.meaning] !== undefined && row[colMap.meaning] !== null ? String(row[colMap.meaning]).trim() : "";

      if (!wordText && !meaningText) continue;

      if (rawChapter) {
        currentChapter = rawChapter;
      }

      let derivativesVal: any = null;
      const rawDerivatives = row[colMap.derivatives] !== undefined && row[colMap.derivatives] !== null ? String(row[colMap.derivatives]).trim() : "";
      if (rawDerivatives) {
        try {
          if (rawDerivatives.startsWith("[") || rawDerivatives.startsWith("{")) {
            derivativesVal = JSON.parse(rawDerivatives);
          } else {
            derivativesVal = rawDerivatives.split(/[,;]+/).map(item => {
              const [w, m] = item.split(/[:：]/).map(s => s.trim());
              return w ? { word: w, meaning: m || "" } : null;
            }).filter(Boolean);
          }
        } catch {
          derivativesVal = [{ word: rawDerivatives, meaning: "" }];
        }
      }

      const freqNum = Number(row[colMap.frequency]);
      const diffNum = Number(row[colMap.difficulty]);

      parsedWords.push({
        chapterName: currentChapter || "Chapter 1",
        word: wordText || meaningText,
        meaning: meaningText || wordText,
        example: row[colMap.example] !== undefined && row[colMap.example] !== null ? String(row[colMap.example]).trim() : null,
        pronunciation: row[colMap.pronunciation] !== undefined && row[colMap.pronunciation] !== null ? String(row[colMap.pronunciation]).trim() : null,
        synonyms: row[colMap.synonyms] !== undefined && row[colMap.synonyms] !== null ? String(row[colMap.synonyms]).trim() : null,
        antonyms: row[colMap.antonyms] !== undefined && row[colMap.antonyms] !== null ? String(row[colMap.antonyms]).trim() : null,
        derivatives: derivativesVal,
        part_of_speech: row[colMap.partOfSpeech] !== undefined && row[colMap.partOfSpeech] !== null ? String(row[colMap.partOfSpeech]).trim() : null,
        note: row[colMap.note] !== undefined && row[colMap.note] !== null ? String(row[colMap.note]).trim() : null,
        frequency: Number.isFinite(freqNum) && freqNum >= 1 && freqNum <= 5 ? freqNum : 0,
        difficulty: Number.isFinite(diffNum) && diffNum >= 1 && diffNum <= 5 ? diffNum : 0,
      });
    }

    return parsedWords;
  };

  const parseExcel = async (file: File): Promise<ParsedWordInput[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
          resolve(parseWorkbookOrCsvData(jsonData));
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsBinaryString(file);
    });
  };

  const parseCSV = (text: string): ParsedWordInput[] => {
    const cleanText = text.replace(/\u0000/g, '');
    const lines = cleanText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const rows = lines.map(line => {
      return line.split(',').map(v => v.trim().replace(/^["'](.*)["']$/, '$1'));
    });
    return parseWorkbookOrCsvData(rows);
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
        const text = await file.text();
        words = parseCSV(text);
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
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        await mutateVocabularyData(user.id, { table: "vocabularies", operation: "insert", payload: vocabulary });

        for (let idx = 0; idx < chapterList.length; idx++) {
          const ch = chapterList[idx];
          await mutateVocabularyData(user.id, {
            table: "chapters",
            operation: "insert",
            payload: {
              id: ch.id,
              vocabulary_id: vocabId,
              name: ch.name,
              description: null,
              order_index: idx,
            },
          });
        }

        const wordsToInsert = words.map((w, index) => ({
          id: crypto.randomUUID(),
          vocabulary_id: vocabId,
          chapter_id: chapterMap.get(w.chapterName) || chapterList[0].id,
          word: w.word,
          meaning: w.meaning,
          example: w.example,
          pronunciation: w.pronunciation,
          synonyms: w.synonyms,
          antonyms: w.antonyms,
          derivatives: w.derivatives ? JSON.stringify(w.derivatives) : null,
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

        toast.success(`단어장이 생성되었습니다! (${chapterList.length}개 챕터, 총 ${words.length}개 단어)`);
        navigate(`/vocabularies/${vocabId}`);
      } else {
        const vocab = localStorageService.saveVocabulary({
          name: vocabularyName.trim(),
          description: finalDescription,
          language: finalLanguage,
        });

        const wordsToInsert = words.map((w, index) => ({
          vocabulary_id: vocab.id,
          chapter_id: null,
          word: w.word,
          meaning: w.meaning,
          example: w.example,
          note: w.note,
          part_of_speech: w.part_of_speech,
          synonyms: w.synonyms,
          antonyms: w.antonyms,
          frequency: w.frequency,
          difficulty: w.difficulty,
          order_index: index,
        }));

        localStorageService.saveWords(wordsToInsert);
        toast.success(`단어장이 생성되었습니다! (${words.length}개 단어)`);
        navigate(`/vocabularies/${vocab.id}`);
      }
    } catch (error) {
      console.error("Error uploading advanced excel file:", error);
      toast.error("엑셀 파일 처리 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <Header title="Excel 단어장 업그레이드 업로드" showBack />
      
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
                  <li>• <strong className="text-foreground">파생어</strong>: 형식 예시 <code>돕다:help, 도움이되는:helpful</code></li>
                  <li>• <strong className="text-foreground">빈도 / 난이도</strong>: 1부터 5 사이의 숫자</li>
                </ul>
              </div>
            </div>

            <div className="rounded-lg bg-background p-4 border border-border space-y-2">
              <h4 className="font-semibold text-primary">챕터 자동 상속 규칙 예시</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                1번 행(첫 단어)에 챕터를 <strong>"Chapter 1"</strong>로 적고, 2번~10번 단어의 챕터 칸을 <strong>비워두면(빈칸)</strong> 단어 1~10은 모두 <strong>"Chapter 1"</strong>에 속하게 됩니다. 11번 단어에 <strong>"Chapter 2"</strong>라고 적으면 이후 비어있는 단어들은 다시 "Chapter 2"로 묶입니다.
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
              {loading ? "처리 및 업로드 중..." : "업그레이드된 단어장 생성하기"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ExcelUpload;
