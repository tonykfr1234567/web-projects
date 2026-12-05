# autopilot.ps1 - Whiteout Survival red-dot & state-machine autopilot (ASCII only)
# Taps every red notification dot and numbered badge, executes 12 state-machine workflows, returns with BACK, loops continuously 24/7.
# Templates hot-reload every step: name__green[__NN].png = green-gated, NN = threshold x100.
# Yellow/orange price buttons and generic blue navigation buttons are never auto-tapped. Create bridge\STOP to stop.
param(
  [string]$Dir = $PSScriptRoot,
  [string]$Serial = "127.0.0.1:21503",
  [int]$MaxSteps = 0,
  [int]$MaxMinutes = 0,
  [string]$Until = "",
  [switch]$Show
)
# kill older autopilot instances before starting (exclude current PID and caller parent PID)
$myParent = 0
try { $myParent = [int](Get-CimInstance Win32_Process -Filter ("ProcessId=" + $PID)).ParentProcessId } catch {}
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.ProcessId -ne $PID -and $_.ProcessId -ne $myParent -and $_.CommandLine -match '-File\s+"?[^"]*autopilot\.ps1' } | ForEach-Object { Write-Host ("stop old autopilot pid " + $_.ProcessId); Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
$cands = @("D:\Program Files\Microvirt\MEmu\adb.exe", "C:\Program Files\Microvirt\MEmu\adb.exe")
$adb = $cands | Where-Object { [System.IO.File]::Exists($_) } | Select-Object -First 1
if (-not $adb) { Write-Host "adb.exe not found"; exit 1 }

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging;
using System.Diagnostics; using System.IO; using System.Runtime.InteropServices;
public class Wos {
  public static Bitmap Capture(string adb, string serial) {
    try {
      var psi = new ProcessStartInfo(adb, "-s " + serial + " exec-out screencap -p");
      psi.UseShellExecute = false; psi.RedirectStandardOutput = true; psi.CreateNoWindow = true;
      var p = Process.Start(psi); var ms = new MemoryStream();
      p.StandardOutput.BaseStream.CopyTo(ms); p.WaitForExit(8000);
      if (ms.Length < 1024) return null;
      ms.Position = 0; return new Bitmap(ms);
    } catch { return null; }
  }
  static byte[] Bytes(Bitmap b, out int stride) {
    var d = b.LockBits(new Rectangle(0,0,b.Width,b.Height), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
    stride = d.Stride; var buf = new byte[stride * b.Height];
    Marshal.Copy(d.Scan0, buf, 0, buf.Length); b.UnlockBits(d); return buf;
  }
  // returns list of "x,y" centers of solid red circles AND numbered red badges (e.g. 7, 25, 99+)
  public static List<int[]> Dots(Bitmap b) {
    int st; var px = Bytes(b, out st); int W = b.Width, H = b.Height;
    var m = new bool[W*H]; var seen = new bool[W*H];
    for (int y=0;y<H;y++) for (int x=0;x<W;x++) { int i=y*st+x*3; int B=px[i],G=px[i+1],R=px[i+2];
      m[y*W+x] = R>200 && G<80 && B<80; }
    var res = new List<int[]>(); var q = new Stack<int>();
    for (int s=0;s<W*H;s++) { if (!m[s]||seen[s]) continue;
      int minx=W,miny=H,maxx=0,maxy=0,c=0; q.Push(s); seen[s]=true;
      while (q.Count>0) { int k=q.Pop(); int x=k%W,y=k/W; c++;
        if(x<minx)minx=x; if(x>maxx)maxx=x; if(y<miny)miny=y; if(y>maxy)maxy=y;
        int[] nb = {k-1,k+1,k-W,k+W};
        foreach (int n in nb) { if (n<0||n>=W*H) continue; if (Math.Abs(n%W-x)>1) continue;
          if (m[n]&&!seen[n]) { seen[n]=true; q.Push(n); } } }
      int w=maxx-minx+1,h=maxy-miny+1;
      if (w>=10&&w<=40&&h>=10&&h<=40&&c>0.55*w*h&&Math.Abs(w-h)<=8) res.Add(new int[]{minx+w/2,miny+h/2}); }
    // Pass 2: wide/numbered badges bridged across white digits (dx=-26..26, dy=-4..4)
    var seen2 = new bool[W*H];
    for (int s=0;s<W*H;s++) { if (!m[s]||seen2[s]) continue;
      int minx=W,miny=H,maxx=0,maxy=0,c=0; q.Push(s); seen2[s]=true;
      while (q.Count>0) { int k=q.Pop(); int x=k%W,y=k/W; c++;
        if(x<minx)minx=x; if(x>maxx)maxx=x; if(y<miny)miny=y; if(y>maxy)maxy=y;
        for (int dy=-4;dy<=4;dy++) for (int dx=-26;dx<=26;dx++) {
          int nx=x+dx, ny=y+dy; if (nx<0||nx>=W||ny<0||ny>=H) continue;
          int n=ny*W+nx; if (m[n]&&!seen2[n]) { seen2[n]=true; q.Push(n); } } }
      int w=maxx-minx+1,h=maxy-miny+1;
      if (w>=15&&w<=65&&h>=11&&h<=38&&w>=h-8&&c>=80&&c>0.16*w*h) {
        int cx=minx+w/2, cy=miny+h/2; bool dup=false;
        foreach (var r in res) if (Math.Abs(r[0]-cx)<25&&Math.Abs(r[1]-cy)<25) { dup=true; break; }
        if (!dup) res.Add(new int[]{cx,cy});
      }
    }
    return res;
  }
  public static ulong Hash(Bitmap b, int x0, int y0, int x1, int y1) {
    var small = new Bitmap(8,8); using (var g = Graphics.FromImage(small)) {
      g.DrawImage(b, new Rectangle(0,0,8,8), new Rectangle(x0,y0,x1-x0,y1-y0), GraphicsUnit.Pixel); }
    int[] v = new int[64]; long sum=0;
    for (int i=0;i<64;i++){ var c=small.GetPixel(i%8,i/8); v[i]=(c.R+c.G+c.B)/3; sum+=v[i]; }
    ulong h=0; long avg=sum/64; for (int i=0;i<64;i++) if (v[i]>avg) h|=(1UL<<i); small.Dispose(); return h;
  }
  public static int Diff(Bitmap a, Bitmap b, int y0, int y1) {
    long d=0,n=0; for (int y=y0;y<y1;y+=6) for (int x=0;x<a.Width;x+=6) {
      var p=a.GetPixel(x,y); var q=b.GetPixel(x,y-y0); d+=Math.Abs(p.R-q.R)+Math.Abs(p.G-q.G)+Math.Abs(p.B-q.B); n++; }
    return (int)(d/(3*n));
  }
  static float[] Gray(Bitmap b, int W, int H) {
    var s = new Bitmap(b, new Size(W,H)); int st; var px = Bytes(s, out st); var g = new float[W*H];
    for (int y=0;y<H;y++) for (int x=0;x<W;x++){int i=y*st+x*3; g[y*W+x]=(px[i]+px[i+1]+px[i+2])/3f;}
    s.Dispose(); return g;
  }
  static void BuildSAT(float[] S, int W, int H, out double[] I1, out double[] I2) {
    int W1 = W + 1; I1 = new double[(W+1)*(H+1)]; I2 = new double[(W+1)*(H+1)];
    for (int y=1; y<=H; y++) { double r1=0, r2=0;
      for (int x=1; x<=W; x++) { double v = S[(y-1)*W + (x-1)]; r1 += v; r2 += v*v;
        I1[y*W1+x] = I1[(y-1)*W1+x] + r1; I2[y*W1+x] = I2[(y-1)*W1+x] + r2; } }
  }
  static Bitmap lastScr = null; static float[] S4 = null, S8 = null;
  static double[] I1_4 = null, I2_4 = null, I1_8 = null, I2_8 = null;
  static byte[] P4 = null, P8 = null; static int st4 = 0, st8 = 0;
  static Dictionary<Bitmap, float[]> TplNormCache = new Dictionary<Bitmap, float[]>();
  public static List<int[]> Find(Bitmap scr, Bitmap tpl, double thr, bool green, int yMin, int yMax) {
    if (scr != lastScr) {
      lastScr = scr; int w4=scr.Width/4, h4=scr.Height/4, w8=scr.Width/8, h8=scr.Height/8;
      var sm4 = new Bitmap(scr, new Size(w4, h4)); P4 = Bytes(sm4, out st4); sm4.Dispose(); S4 = new float[w4*h4];
      for (int y=0;y<h4;y++) for (int x=0;x<w4;x++){int i=y*st4+x*3; S4[y*w4+x]=(P4[i]+P4[i+1]+P4[i+2])/3f;}
      BuildSAT(S4, w4, h4, out I1_4, out I2_4);
      var sm8 = new Bitmap(scr, new Size(w8, h8)); P8 = Bytes(sm8, out st8); sm8.Dispose(); S8 = new float[w8*h8];
      for (int y=0;y<h8;y++) for (int x=0;x<w8;x++){int i=y*st8+x*3; S8[y*w8+x]=(P8[i]+P8[i+1]+P8[i+2])/3f;}
      BuildSAT(S8, w8, h8, out I1_8, out I2_8);
    }
    int K = (tpl.Width * tpl.Height > 45000) ? 8 : 4;
    int W = scr.Width/K, H = scr.Height/K, W1 = W + 1;
    var S = (K == 8) ? S8 : S4; var I1 = (K == 8) ? I1_8 : I1_4; var I2 = (K == 8) ? I2_8 : I2_4;
    var px = (K == 8) ? P8 : P4; int st = (K == 8) ? st8 : st4;
    var res = new List<int[]>();
    int tw = Math.Max(5, tpl.Width/K), th = Math.Max(5, tpl.Height/K);
    float[] Tn;
    if (!TplNormCache.TryGetValue(tpl, out Tn)) {
      var T = Gray(tpl, tw, th);
      double m=0; foreach(var v in T) m+=v; m/=T.Length; double sd=0; foreach(var v in T) sd+=(v-m)*(v-m); sd=Math.Sqrt(sd/T.Length);
      if (sd<1) { TplNormCache[tpl] = null; return res; }
      Tn = new float[T.Length]; for(int i=0;i<T.Length;i++) Tn[i]=(float)((T[i]-m)/sd);
      TplNormCache[tpl] = Tn;
    }
    if (Tn == null) return res;
    int N = tw*th;
    int sy0 = Math.Max(0, yMin / K), sy1 = Math.Min(H - th, yMax / K);
    for (int y=sy0; y<=sy1; y++) { int y0 = y*W1, y1 = (y+th)*W1;
      for (int x=0; x<=W-tw; x++) {
        if (green) { int cx=x+tw/2, cy=y+th/2; int i=cy*st+cx*3; int B=px[i],G=px[i+1],R=px[i+2];
          if (!(G>140 && G>R+20 && G>B+30)) continue; }
        int x1 = x + tw;
        double sm2 = I1[y1+x1] - I1[y0+x1] - I1[y1+x] + I1[y0+x];
        double ss  = I2[y1+x1] - I2[y0+x1] - I2[y1+x] + I2[y0+x];
        double mn = sm2 / N; double s2 = Math.Sqrt(Math.Max(0, ss/N - mn*mn)); if (s2 < 5) continue;
        double dot = 0;
        for (int dy=0; dy<th; dy++) { int srow = (y+dy)*W + x, trow = dy*tw;
          for (int dx=0; dx<tw; dx++) dot += S[srow+dx] * Tn[trow+dx]; }
        double c = dot / (N * s2);
        if (c >= thr) { int fx=(x+tw/2)*K, fy=(y+th/2)*K; bool dup=false;
          foreach (var r in res) if (Math.Abs(r[0]-fx)<60&&Math.Abs(r[1]-fy)<40) { dup=true; break; }
          if (!dup) res.Add(new int[]{fx,fy}); } } }
    return res;
  }
  // green rounded claim/free action buttons only (blue navigation buttons excluded to avoid false jumps)
  public static List<int[]> Buttons(Bitmap b) {
    int st; var px = Bytes(b, out st); int W = b.Width, H = b.Height;
    var res = new List<int[]>();
    var m = new bool[W*H]; var seen = new bool[W*H];
    for (int y=0;y<H;y++) for (int x=0;x<W;x++) { int i=y*st+x*3; int B=px[i],G=px[i+1],R=px[i+2];
      m[y*W+x] = (G>140&&R<140&&B<130&&G-R>50); }
    var q = new Stack<int>();
    for (int s=0;s<W*H;s++) { if (!m[s]||seen[s]) continue;
      int minx=W,miny=H,maxx=0,maxy=0,c=0; q.Push(s); seen[s]=true;
      while (q.Count>0) { int k=q.Pop(); int x=k%W,y=k/W; c++;
        if(x<minx)minx=x; if(x>maxx)maxx=x; if(y<miny)miny=y; if(y>maxy)maxy=y;
        int[] nb = {k-1,k+1,k-W,k+W};
        foreach (int n in nb) { if (n<0||n>=W*H) continue; if (Math.Abs(n%W-x)>1) continue;
          if (m[n]&&!seen[n]) { seen[n]=true; q.Push(n); } } }
      int w=maxx-minx+1,h=maxy-miny+1;
      if (w>=90&&w<=460&&h>=40&&h<=130&&c>0.5*w*h&&w>=1.5*h&&w<=8*h&&miny+h/2>200) res.Add(new int[]{minx+w/2,miny+h/2}); }
    return res;
  }
  public static int[] FindColor(Bitmap scr, Bitmap tpl) {
    int f=8; int W=scr.Width/f,H=scr.Height/f, tw=tpl.Width/f, th=tpl.Height/f;
    var s=new Bitmap(scr,new Size(W,H)); var t=new Bitmap(tpl,new Size(tw,th));
    int ss,ts; var S=Bytes(s,out ss); var T=Bytes(t,out ts); s.Dispose(); t.Dispose();
    double best=double.MaxValue; int bx=0,by=0;
    for (int y=0;y<=H-th;y++) for (int x=0;x<=W-tw;x++) { double d=0;
      for (int yy=0;yy<th;yy++) for (int xx=0;xx<tw;xx++) for (int c=0;c<3;c++) {
        int a=S[(y+yy)*ss+(x+xx)*3+c], b=T[yy*ts+xx*3+c]; d+=(a-b)*(a-b); }
      d/=tw*th*3; if (d<best){best=d;bx=x;by=y;} }
    return new int[]{(bx+tw/2)*f,(by+th/2)*f,(int)best};
  }
  public static void SaveSmall(Bitmap b, string path) {
    var s = new Bitmap(b, new Size(b.Width/2, b.Height/2)); s.Save(path, ImageFormat.Jpeg); s.Dispose();
  }
}
"@

function Tap($x, $y) { & $adb -s $Serial shell input tap $x $y | Out-Null }
function Ensure-Device {
  $st = (& $adb devices 2>&1 | Out-String)
  if ($st -match ([regex]::Escape($Serial) + "\s+device")) { return $true }
  Log ("adb not ready (" + ($st -replace "\s+"," ").Trim() + ") -> recover")
  & $adb disconnect $Serial 2>&1 | Out-Null
  & $adb connect $Serial 2>&1 | Out-Null
  Start-Sleep -Seconds 3
  $st = (& $adb devices 2>&1 | Out-String)
  if ($st -match ([regex]::Escape($Serial) + "\s+device")) { Log "reconnected"; return $true }
  $memuc = Join-Path (Split-Path $adb) "memuc.exe"
  if ([System.IO.File]::Exists($memuc)) {
    $run = ""
    try {
      $psiM = New-Object System.Diagnostics.ProcessStartInfo($memuc, "isvmrunning -i 0")
      $psiM.UseShellExecute = $false; $psiM.RedirectStandardOutput = $true; $psiM.CreateNoWindow = $true
      $pM = [System.Diagnostics.Process]::Start($psiM)
      if ($pM.WaitForExit(15000)) { $run = $pM.StandardOutput.ReadToEnd() } else { try { $pM.Kill() } catch {} }
    } catch {}
    $actArgs = if ($run -match "Running") { "reboot -i 0" } else { "start -i 0" }
    Log ("memuc " + $actArgs)
    try {
      $psiR = New-Object System.Diagnostics.ProcessStartInfo($memuc, $actArgs)
      $psiR.UseShellExecute = $false; $psiR.CreateNoWindow = $true
      [System.Diagnostics.Process]::Start($psiR) | Out-Null
    } catch {}
  } else { Log "memuc.exe not found" }
  for ($w = 0; $w -lt 24; $w++) {
    Start-Sleep -Seconds 10
    & $adb connect $Serial 2>&1 | Out-Null
    $st = (& $adb devices 2>&1 | Out-String)
    if ($st -match ([regex]::Escape($Serial) + "\s+device")) { Log "emulator back"; Start-Sleep -Seconds 20; return $false }
  }
  Log "emulator still offline"
  return $false
}
function Ensure-Game {
  if (-not (Ensure-Device)) { return $false }
  $f = (& $adb -s $Serial shell dumpsys window 2>$null | Select-String -Pattern "mCurrentFocus" | Out-String)
  if ($f -notmatch "com\.gof") {
    Log ("game not in foreground -> relaunch (" + $f.Trim() + ")")
    & $adb -s $Serial shell monkey -p com.gof.china -c android.intent.category.LAUNCHER 1 | Out-Null
    Start-Sleep -Seconds 45
    return $false
  }
  return $true
}
function Swipe($x1,$y1,$x2,$y2) { & $adb -s $Serial shell input swipe $x1 $y1 $x2 $y2 500 | Out-Null; Start-Sleep -Milliseconds 1500 }
$furnacePath = Join-Path $Dir "furnace.png"
$furnace = $null; if ([System.IO.File]::Exists($furnacePath)) { $fb = [System.IO.File]::ReadAllBytes($furnacePath); $fms = New-Object System.IO.MemoryStream(,$fb); $furnace = New-Object System.Drawing.Bitmap $fms }
$lastFurnace = [datetime]::MinValue
function Visit-Furnace {
  if ($furnace -eq $null) { return }
  $moves = @(@(450,500,450,1000),@(450,500,450,1000),@(300,800,700,800),@(450,1000,450,500),@(450,1000,450,500),@(450,1000,450,500),@(700,800,300,800),@(700,800,300,800),@(450,500,450,1000),@(450,500,450,1000),@(450,500,450,1000))
  for ($i = 0; $i -le $moves.Count; $i++) {
    $b = [Wos]::Capture($adb, $Serial); if ($b -eq $null) { continue }
    $r = [Wos]::FindColor($b, $furnace); $b.Dispose()
    if ($r[2] -lt 900) { Log ("furnace found at {0},{1} (d={2}) -> TAP" -f $r[0],$r[1],$r[2]); Tap $r[0] $r[1]; Start-Sleep -Milliseconds 2000; $m2 = [Wos]::Capture($adb, $Serial); if ($m2 -ne $null) { $m2.Save((Join-Path $Dir "screens\furnace_menu.png")); $m2.Dispose() }; return }
    if ($i -lt $moves.Count) { $m = $moves[$i]; Swipe $m[0] $m[1] $m[2] $m[3] }
  }
  Log "furnace not found"
}
function Back() { & $adb -s $Serial shell input keyevent 4 | Out-Null }

$stamp = (Get-Date).ToString("yyyyMMdd_HHmm")
$shotDir = Join-Path $Dir ("screens\auto_" + $stamp)
[System.IO.Directory]::CreateDirectory($shotDir) | Out-Null
$logPath = Join-Path $Dir ("logs\auto_" + $stamp + ".md")
[System.IO.Directory]::CreateDirectory((Split-Path $logPath)) | Out-Null
$stopFile = Join-Path $Dir "bridge\STOP"
if ([System.IO.File]::Exists($stopFile)) { [System.IO.File]::Delete($stopFile) }
$refPath = Join-Path $Dir "ref_main_bar.png"
$tplDir = Join-Path $Dir "templates"
$tplCache = @{}
function Load-Templates {
  $out = @()
  if (-not [System.IO.Directory]::Exists($tplDir)) { return ,$out }
  foreach ($f in [System.IO.Directory]::GetFiles($tplDir, "*.png")) {
    $key = $f + "|" + [System.IO.File]::GetLastWriteTimeUtc($f).Ticks
    if (-not $tplCache.ContainsKey($key)) {
      $bytes = [System.IO.File]::ReadAllBytes($f); $ms = New-Object System.IO.MemoryStream(,$bytes)
      $tplCache[$key] = New-Object System.Drawing.Bitmap $ms
    }
    $name = [System.IO.Path]::GetFileNameWithoutExtension($f)
    $thr = 0.75; if ($name -match "__(\d+)$") { $thr = [int]$matches[1] / 100.0 } elseif ($name -like "deny__*") { $thr = 0.78 } elseif ($name -like "*__green*") { $thr = 0.68 }
    if ($name -like "intel__*") { $thr = [Math]::Min($thr, 0.72) }
    $out += ,@($name, $tplCache[$key], ($name -like "*__green*"), $thr)
  }
  return ,$out
}
$ref = $null; if ([System.IO.File]::Exists($refPath)) { $rb = [System.IO.File]::ReadAllBytes($refPath); $rms = New-Object System.IO.MemoryStream(,$rb); $ref = New-Object System.Drawing.Bitmap $rms }
function Log($t) { Write-Host $t; [System.IO.File]::AppendAllText($logPath, $t + "`r`n") }

& $adb connect $Serial | Out-Null
Log ("# autopilot " + $stamp)
$tries = @{}      # key: MAIN|gx|gy or SUB|gx|gy -> tap count
$start = Get-Date; $idleMain = 0; $backs = 0; $taps = 0; $subSteps = 0
$lastDecree = [datetime]::MinValue; $lastHero = [datetime]::MinValue; $lastPet = [datetime]::MinValue
$lastIntel = [datetime]::MinValue; $lastChanggui = [datetime]::MinValue; $lastChaozhi = [datetime]::MinValue; $lastLeague = [datetime]::MinValue; $lastIsland = [datetime]::MinValue; $lastTrek = [datetime]::MinValue
$lastStore = [datetime]::MinValue; $lastSidebar = [datetime]::MinValue; $lastSkipMarch = [datetime]::MinValue; $intelHasMore = $false; $sidebarHasMore = $false
$deadline = [datetime]::MaxValue
if ($Until -ne "") {
  $deadline = [datetime]::Today.Add([timespan]::Parse($Until))
  if ($deadline -lt (Get-Date)) { $deadline = $deadline.AddDays(1) }
  Log ("run until " + $deadline.ToString("s"))
} else {
  Log "run continuously (24/7)"
}
for ($step = 1; ; $step++) {
  if ((Get-Date) -ge $deadline) { Log "deadline reached"; break }
  if ([System.IO.File]::Exists($stopFile)) { Log "STOP file found"; break }
  if (-not (Ensure-Game)) { $tries = @{}; $subSteps = 0; continue }
  $bmp = [Wos]::Capture($adb, $Serial)
  if ($bmp -eq $null) { Start-Sleep -Milliseconds 1000; continue }
  $cloudPts = 0
  foreach ($cpt in @(@(100,40), @(450,40), @(450,800), @(100,1540), @(800,1540))) {
    $cp = $bmp.GetPixel($cpt[0], $cpt[1])
    if ($cp.R -gt 195 -and $cp.G -gt 205 -and $cp.B -gt 215) { $cloudPts++ }
  }
  if ($cloudPts -eq 5) {
    $bmp.Dispose()
    Log ("{0:D3} cloud transition -> wait 1.5s" -f $step)
    Start-Sleep -Milliseconds 1500
    continue
  }
  $isMain = $false
  if ($ref -ne $null) { $isMain = ([Wos]::Diff($bmp, $ref, 1470, 1600) -lt 5) }
  $sh = if ($isMain) { "MAIN" } else { "SUB" }
  $dots = [Wos]::Dots($bmp)
  $btns = @()
  $denied = $false; $denyList = @(); $rep = @(); $returnCityHits = @(); $dealFreeHits = @()
  $isBag = $false; $isEquipTab = $false; $isEquipDetail = $false; $isMasteryForge = $false
  $isHeroList = $false; $isHeroDetail = $false; $isStarUp = $false; $isAllianceMenu = $false; $isChiefDecree = $false; $isLeagueTask = $false; $isPetSkill = $false; $hasPetOx = $false
  $isVipPage = $false; $isVipLoginPopup = $false; $isBankPopup = $false; $isBankTab = $false; $isAllianceMobilization = $false; $isWeeklyCard = $false; $isAllianceChest = $false; $isPetAllyShare = $false; $isIntelMap = $false; $isFoundry = $false; $exclHits = @()
  $isLeftSidebar = $false; $isPetTreasure = $false; $isPetSearching = $false; $isChanggui = $false; $isChaozhi = $false; $isDailyDeal = $false; $isIsland = $false; $isIslandShop = $false; $isHealPopup = $false; $isCarnivalPopup = $false; $isMarchScreen = $false; $isTrek = $false; $isDigTreasure = $false
  foreach ($tp in (Load-Templates)) {
    if ($isMain -and $tp[0] -notlike "main__*" -and $tp[0] -notlike "popup__*" -and $tp[0] -notlike "meta__left_sidebar*" -and $tp[0] -notlike "sidebar__*" -and $tp[0] -notlike "meta__wodehaidao*" -and $tp[0] -notlike "meta__zhiliaoshangbing*" -and $tp[0] -notlike "meta__kuanghuandacu*" -and $tp[0] -notlike "meta__fengshengdezhaodai*" -and $tp[0] -notlike "meta__chenxihuili*" -and $tp[0] -notlike "meta__minyixinjian*" -and $tp[0] -notlike "meta__xunbaowancheng*") { continue }
    if (-not $isMain -and $tp[0] -like "main__*" -and $tp[0] -notlike "main__shangbing*") { continue }
    $hits = [Wos]::Find($bmp, $tp[1], $tp[3], $tp[2], 0, 1600)
    if ($tp[0] -like "deny__*") { if ($hits.Count -gt 0) { $denyList += ,$tp[0] } }
    elseif ($tp[0] -like "popup__chongxinlianjie*" -or $tp[0] -like "f_yijianlingqu__green*") { foreach ($hit in $hits) { $rep += ,$hit } }
    elseif ($tp[0] -like "meta__left_sidebar*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -gt 260 -and $hits[0][1] -lt 450 -and $hits[0][0] -lt 350) {
        $sc = if ($tries.ContainsKey("SIDEBAR_SCROLL")) { $tries["SIDEBAR_SCROLL"] } else { 0 }
        $isMain = $false; $isLeftSidebar = $true; $sh = "SIDEBAR_P" + $sc
        for ($gy = 380; $gy -le 1060; $gy += 20) {
          $p = $bmp.GetPixel(512, $gy)
          if ($p.G -gt 190 -and $p.R -lt 80 -and $p.B -lt 140) {
            $dup = $false
            foreach ($e in $btns) { if ([Math]::Abs($e[1] - ($gy + 10)) -lt 45) { $dup = $true; break } }
            if (-not $dup) { $btns += ,@(512, ($gy + 10)) }
          }
        }
      }
    }
    elseif ($tp[0] -like "sidebar__shengmingzhishu*") {
      if (((Get-Date) - $lastIsland).TotalMinutes -ge 30) {
        foreach ($hit in $hits) {
          if ($hit[0] -lt 400 -and $hit[1] -gt 350 -and $hit[1] -lt 1050) {
            $gTree = 0
            for ($txx = 185; $txx -le 355; $txx += 6) {
              for ($tyy = [Math]::Min(1599, $hit[1] + 15); $tyy -le [Math]::Min(1599, $hit[1] + 42); $tyy += 4) {
                $ptT = $bmp.GetPixel($txx, $tyy)
                if ($ptT.G -gt 105 -and $ptT.B -lt 55 -and ($ptT.G - $ptT.B) -gt 60) { $gTree++ }
              }
            }
            if ($gTree -ge 5) { $btns += ,@(505, $hit[1] + 15) }
          }
        }
      }
    }
    elseif ($tp[0] -like "sidebar__xueyuanyouli*") {
      if (((Get-Date) - $lastTrek).TotalMinutes -ge 30 -and $tries.ContainsKey("SIDEBAR_SCROLL") -and $tries["SIDEBAR_SCROLL"] -ge 2) {
        foreach ($hit in $hits) {
          if ($hit[0] -lt 400 -and $hit[1] -gt 880 -and $hit[1] -lt 1050) {
            $gTrek = 0
            for ($txx = 185; $txx -le 365; $txx += 6) {
              for ($tyy = [Math]::Min(1599, $hit[1] + 15); $tyy -le [Math]::Min(1599, $hit[1] + 45); $tyy += 4) {
                $ptT = $bmp.GetPixel($txx, $tyy)
                if ($ptT.G -gt 105 -and $ptT.B -lt 55 -and ($ptT.G - $ptT.B) -gt 60) { $gTrek++ }
              }
            }
            if ($gTrek -ge 5) { $btns += ,@(545, $hit[1] + 15) }
          }
        }
      }
    }
    elseif ($tp[0] -like "meta__dixintanxian*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -lt 120) {
        $sh = "DEEPEARTH"
        $exCnt = 0
        for ($ey = 250; $ey -le 330; $ey += 5) {
          for ($ex = 550; $ex -le 615; $ex += 5) {
            $pe = $bmp.GetPixel($ex, $ey)
            if ($pe.R -gt 200 -and $pe.G -gt 110 -and $pe.B -lt 90) { $exCnt++ }
          }
        }
        if ($exCnt -ge 4) { $btns += ,@(580, 350) }
      }
    }
    elseif ($tp[0] -like "meta__zhiliaoshangbing*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -lt 450) {
        $isMain = $false; $isHealPopup = $true; $sh = "HEAL"
        $pxH = $bmp.GetPixel(645, 1070)
        if (($pxH.B -gt 170 -and $pxH.B -gt $pxH.R + 40) -or ($pxH.R -gt 200 -and $pxH.G -gt 90 -and $pxH.B -lt 80)) { $btns += ,@(645, 1070) }
      }
    }
    elseif ($tp[0] -like "meta__kuanghuandacu*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -lt 400) { $isMain = $false; $isCarnivalPopup = $true; $sh = "CARNIVAL" }
    }
    elseif ($tp[0] -like "meta__bingying_xunlian*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -gt 1400) {
        $pxTr = $bmp.GetPixel(690, 1510)
        if ($pxTr.B -gt 170 -and $pxTr.B -gt $pxTr.R + 40) { $sh = "BARRACKS"; $btns += ,@(690, 1510) }
      }
    }
    elseif ($tp[0] -like "meta__zhuanshuzhuangbei_mianfei*") {
      foreach ($hit in $hits) { if ($hit[1] -gt 1100) { $btns += ,$hit } }
    }
    elseif ($tp[0] -like "meta__meiritehui*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -lt 360) { $isDailyDeal = $true; $sh = "DEAL" }
    }
    elseif ($tp[0] -like "btn__meiritehui_mianfei*") {
      foreach ($hit in $hits) { $dealFreeHits += ,$hit }
    }
    elseif ($tp[0] -like "meta__yinhang_tab*") {
      if ($hits.Count -gt 0) {
        $isBankTab = $true; $sh = "BANKTAB"
        $pxB1 = $bmp.GetPixel(260, 1075)
        if (($pxB1.G -gt 150 -and $pxB1.G -gt $pxB1.R + 40) -or ($pxB1.B -gt 160 -and $pxB1.B -gt $pxB1.R + 30)) { $btns += ,@(260, 1075) }
      }
    }
    elseif ($tp[0] -like "meta__changguihuodong*") { if ($hits.Count -gt 0 -and $bmp.GetPixel(54, 42).B -gt 180) { $isChanggui = $true } }
    elseif ($tp[0] -like "meta__chaozhihuodong*") { if ($hits.Count -gt 0 -and $bmp.GetPixel(54, 42).B -gt 180) { $isChaozhi = $true } }
    elseif ($tp[0] -like "meta__wodehaidao*") {
      if ($hits.Count -gt 0 -and $hits[0][0] -lt 120 -and $hits[0][1] -gt 880 -and $hits[0][1] -lt 1060) {
        $isMain = $false; $isIsland = $true; $sh = "ISLAND"; $lastIsland = Get-Date
        for ($gy = 380; $gy -le 1120; $gy += 12) {
          for ($gx = 180; $gx -le 680; $gx += 12) {
            $p = $bmp.GetPixel($gx, $gy)
            if ($p.G -gt 160 -and $p.R -lt 70 -and $p.B -lt 110 -and ($p.G - $p.R) -gt 100) {
              $dup = $false
              foreach ($e in $btns) { if ([Math]::Abs($e[0]-($gx+10)) -lt 80 -and [Math]::Abs($e[1]-($gy+10)) -lt 80) { $dup = $true; break } }
              if (-not $dup) { $btns += ,@(($gx+10), ($gy+10)) }
            }
          }
        }
      }
    }
    elseif ($tp[0] -like "meta__zaoyudaodanxueren*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -lt 150) {
        $isMain = $false; $sh = "SNOWMAN"
        $rep += ,@(450, 1480)
      }
    }
    elseif ($tp[0] -like "meta__caiquantiaozhan*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -lt 300) {
        $isMain = $false; $sh = "RPS"
        $gxRps = @(285, 450, 615)[$step % 3]
        Tap $gxRps 1050; Start-Sleep -Milliseconds 350
        $rep += ,@(450, 1275)
      }
    }
    elseif ($tp[0] -like "meta__fajuebaozang*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -lt 150) {
        $isMain = $false; $isDigTreasure = $true; $sh = "DIG"
        if (-not $tries.ContainsKey("DIG_STEPS")) { $tries["DIG_STEPS"] = 0 }
        $iceTiles = @()
        for ($gy = 880; $gy -le 1360; $gy += 55) {
          for ($gx = 220; $gx -le 680; $gx += 55) {
            $p = $bmp.GetPixel($gx, $gy); $p2 = $bmp.GetPixel($gx + 16, $gy)
            if ($p.R -gt 195 -and $p.G -gt 215 -and $p.B -gt 228 -and $p2.R -gt 195 -and $p2.G -gt 215 -and $p2.B -gt 228) {
              $dup = $false
              foreach ($e in $iceTiles) { if ([Math]::Abs($e[0]-$gx) -lt 70 -and [Math]::Abs($e[1]-$gy) -lt 70) { $dup = $true; break } }
              if (-not $dup) { $iceTiles += ,@($gx, $gy) }
            }
          }
        }
        if ($iceTiles.Count -gt 0 -and $tries["DIG_STEPS"] -lt 25) {
          $tries["DIG_STEPS"]++
          $rep += ,$iceTiles[0]
        } else {
          $rep += ,@(82, 78)
        }
      }
    }
    elseif ($tp[0] -like "meta__youli_screen*") {
      if ($hits.Count -gt 0 -and $hits[0][0] -gt 740 -and $hits[0][1] -gt 130 -and $hits[0][1] -lt 320) {
        $isMain = $false; $isTrek = $true; $sh = "TREK"; $tries.Remove("DIG_STEPS")
        $pOne1 = $bmp.GetPixel(478, 1516); $pOne2 = $bmp.GetPixel(478, 1524)
        $isZeroSupply = ($pOne1.R -gt 170 -and $pOne1.G -lt 85 -and $pOne1.B -lt 85 -and $pOne2.R -gt 170 -and $pOne2.G -lt 85 -and $pOne2.B -lt 85)
        $pTk1 = $bmp.GetPixel(360, 1500); $pTk2 = $bmp.GetPixel(540, 1500)
        $isNextBtnReady = (($pTk1.R -gt 220 -and $pTk1.G -gt 110 -and $pTk1.G -lt 175 -and $pTk1.B -lt 50 -and $pTk2.R -gt 220 -and $pTk2.B -lt 50) -or ($pTk1.B -gt 200 -and $pTk1.B -gt $pTk1.R + 90 -and $pTk2.B -gt 200 -and $pTk2.B -gt $pTk2.R + 90) -or ($pTk1.G -gt 140 -and $pTk1.G -gt $pTk1.R + 40))
        $pMotoDot = $bmp.GetPixel(854, 266)
        $hasMotoDot = ($pMotoDot.R -gt 200 -and $pMotoDot.G -lt 80 -and $pMotoDot.B -lt 80 -and ($isZeroSupply -or $isNextBtnReady))
        if ($hasMotoDot) { $btns += ,@(815, 290) }
        for ($rx = 858; $rx -le 892; $rx += 6) {
          for ($ry = 24; $ry -le 52; $ry += 6) {
            $pSD = $bmp.GetPixel($rx, $ry)
            if ($pSD.R -gt 200 -and $pSD.G -lt 80 -and $pSD.B -lt 80 -and ($isZeroSupply -or $isNextBtnReady)) { $btns += ,@(865, 58); $rx = 900; break }
          }
        }
        if ($isZeroSupply -and -not $hasMotoDot) {
          $lastTrek = Get-Date; $tries["TREK_WAIT"] = 5
        } elseif ($isNextBtnReady -and -not $hasMotoDot) {
          $rep += ,@(450, 1510)
        }
        for ($tyk = 980; $tyk -le 1320; $tyk += 35) {
          $pC1 = $bmp.GetPixel(300, $tyk); $pC2 = $bmp.GetPixel(600, $tyk)
          if (($pC1.B -gt 200 -and $pC1.B -gt $pC1.R + 100 -and $pC2.B -gt 200 -and $pC2.B -gt $pC2.R + 100) -or ($pC1.R -gt 235 -and $pC1.G -gt 175 -and $pC1.B -lt 135 -and $pC2.R -gt 235 -and $pC2.G -gt 175 -and $pC2.B -lt 135)) {
            $rep += ,@(450, $tyk); break
          }
        }
      }
    }
    elseif ($tp[0] -like "meta__haidaoshangdian*") { if ($hits.Count -gt 0) { $isIslandShop = $true; $sh = "ISHOP" } }
    elseif ($tp[0] -like "meta__chongwuxunbao*") { if ($hits.Count -gt 0 -and $hits[0][1] -lt 120) { $isPetTreasure = $true; $sh = "PTREAS" } }
    elseif ($tp[0] -like "meta__xunbaozhong*") { if ($hits.Count -gt 0) { $isPetSearching = $true; $sh = "PSEARCH" } }
    elseif ($tp[0] -like "meta__fengshengdezhaodai*") { if ($hits.Count -gt 0) { $px = $bmp.GetPixel(450, 1185); if ($px.G -gt 140 -and $px.G -gt $px.R + 40) { $rep += ,@(450, 1185) } } }
    elseif ($tp[0] -like "meta__chenxihuili*") { if ($hits.Count -gt 0) { $px = $bmp.GetPixel(450, 1150); if ($px.G -gt 140 -and $px.G -gt $px.R + 40) { $rep += ,@(450, 1150) } } }
    elseif ($tp[0] -like "meta__tongshuai_header*") { if ($hits.Count -gt 0) { $isVipPage = $true; $px = $bmp.GetPixel(654, 825); if ($px.G -gt 140 -and $px.G -gt $px.R + 40) { $btns += ,@(654, 825) }; $px2 = $bmp.GetPixel(825, 160); if ($px2.R -gt 200 -and $px2.G -lt 90) { $btns += ,@(804, 182) } } }
    elseif ($tp[0] -like "popup__lianxudenglu_header*") { if ($hits.Count -gt 0) { $isVipLoginPopup = $true; $btns += ,@(160, 1280) } }
    elseif ($tp[0] -like "meta__yinhang_popup*") { if ($hits.Count -gt 0) { $isBankPopup = $true; $btns += ,@(620, 955); $btns += ,@(620, 1110) } }
    elseif ($tp[0] -like "meta__lianmengdazuozhan*") {
      if ($hits.Count -gt 0) {
        $isAllianceMobilization = $true
        foreach ($cy in @(865, 1016)) {
          foreach ($cx in @(175, 330, 480, 625, 765)) {
            $pBar = $bmp.GetPixel([Math]::Max(0, $cx - 42), [Math]::Min(1599, $cy + 6))
            if ($pBar.R -gt 200 -and $pBar.G -gt 115 -and $pBar.B -lt 95) { $btns += ,@($cx, $cy) }
          }
        }
      }
    }
    elseif ($tp[0] -like "meta__tehuizhouka*") { if ($hits.Count -gt 0) { $isWeeklyCard = $true; $px = $bmp.GetPixel(766, 867); if ($px.G -gt 140 -and $px.G -gt $px.R + 40) { $btns += ,@(766, 867) } } }
    elseif ($tp[0] -like "meta__lianmengbaoxiang*") { if ($hits.Count -gt 0) { $isAllianceChest = $true; $px = $bmp.GetPixel(380, 1480); if ($px.G -gt 140 -and $px.G -gt $px.R + 40) { $btns += ,@(450, 1485) }; $pxB = $bmp.GetPixel(556, 204); if ($pxB.R -gt 160 -and $pxB.G -lt 70 -and $pxB.B -lt 70) { $btns += ,@(450, 345) } } }
    elseif ($tp[0] -like "meta__lianmengbaozang*") { if ($hits.Count -gt 0 -and $hits[0][1] -lt 250) { $isPetAllyShare = $true; $sh = "PALLY"; $px = $bmp.GetPixel(380, 1350); if ($px.G -gt 140 -and $px.G -gt $px.R + 40) { $btns += ,@(450, 1350) }; $pxTab = $bmp.GetPixel(745, 232); if ($pxTab.R -gt 200 -and $pxTab.G -lt 80) { $btns += ,@(615, 250) } } }
    elseif ($tp[0] -like "main__chongwuxunbao_bubble*") { foreach ($hit in $hits) { if ($isMain -and $hit[1] -gt 900 -and $hit[1] -lt 1400) { $btns += ,$hit } } }
    elseif ($tp[0] -like "youli__xiayizhan*" -or $tp[0] -like "v_youli_xiayizhan*") {
      $pOne1 = $bmp.GetPixel(478, 1516); $pOne2 = $bmp.GetPixel(478, 1524)
      if (-not ($pOne1.R -gt 170 -and $pOne1.G -lt 85 -and $pOne1.B -lt 85 -and $pOne2.R -gt 170 -and $pOne2.G -lt 85 -and $pOne2.B -lt 85)) {
        foreach ($hit in $hits) { if ($hit[1] -gt 1400) { $rep += ,$hit } }
      }
    }
    elseif ($tp[0] -like "youli__kaishizhandou*" -or $tp[0] -like "w_youli_kaishizhandou*" -or $tp[0] -like "x_youli_tiaoguo*") { foreach ($hit in $hits) { if ($hit[1] -gt 1400) { $rep += ,$hit } } }
    elseif ($tp[0] -like "o_xunbaopaiqian*") { foreach ($hit in $hits) { $btns += ,$hit } }
    elseif ($tp[0] -like "y_youli_leyixiaolao*" -or $tp[0] -like "p_kaishixunbao*") { foreach ($hit in $hits) { $rep += ,$hit } }
    elseif ($tp[0] -like "huoche__chest_bubble*") { foreach ($hit in $hits) { if ($hit[1] -gt 650 -and $hit[1] -lt 780) { $rep += ,$hit } } }
    elseif ($tp[0] -like "huoche__husongjiangli*") { if ($hits.Count -gt 0) { $rep += ,@(450, 1520) } }
    elseif ($tp[0] -like "huoche__fabuxiezhu_btn*" -or $tp[0] -like "huoche__husong_btn*" -or $tp[0] -like "huoche__yaoqingchufa_btn*") {
      foreach ($hit in $hits) {
        if ($hit[1] -gt 800) {
          $pxHc = $bmp.GetPixel([Math]::Max(0, $hit[0] - 110), $hit[1])
          if ($pxHc.B -gt 165 -and $pxHc.B -gt $pxHc.R + 40) { $btns += ,$hit }
        }
      }
    }
    elseif ($tp[0] -like "meta__wodehuoche*") {
      if ($hits.Count -gt 0 -and $hits[0][0] -lt 280 -and $hits[0][1] -gt 240 -and $hits[0][1] -lt 360) {
        $isBag = $true; $sh = "TRUCK"
        $sxL = 0; $syL = 0; $cntL = 0; $sxR = 0; $syR = 0; $cntR = 0
        for ($gy = 660; $gy -le 770; $gy += 2) {
          for ($gx = 220; $gx -le 680; $gx += 2) {
            $p = $bmp.GetPixel($gx, $gy)
            if ($p.R -gt 240 -and $p.G -gt 235 -and $p.B -gt 215) {
              if ($gx -lt 445) { $sxL += $gx; $syL += $gy; $cntL++ } else { $sxR += $gx; $syR += $gy; $cntR++ }
            }
          }
        }
        if ($cntL -gt 50) { $rep += ,@([int]($sxL/$cntL), [int]($syL/$cntL)) }
        if ($cntR -gt 50) { $rep += ,@([int]($sxR/$cntR), [int]($syR/$cntR)) }
        # Check green '+' on left truck (292, 920) or right truck (604, 920)
        $pTL = $bmp.GetPixel(292, 920); if ($pTL.G -gt 200 -and $pTL.G -gt $pTL.R + 90) { $btns += ,@(292, 920) }
        $pTR = $bmp.GetPixel(604, 920); if ($pTR.G -gt 200 -and $pTR.G -gt $pTR.R + 90) { $btns += ,@(604, 920) }
        # Check red dot on bottom-right 'Publish Assist' (830, 1500)
        $pAst = $bmp.GetPixel(880, 1450); if ($pAst.R -gt 200 -and $pAst.G -lt 80) { $btns += ,@(830, 1500) }
      }
    }
    elseif ($tp[0] -like "intel__yijianlingqu*") { foreach ($hit in $hits) { $lastIntel = Get-Date; $intelHasMore = $true; $rep += ,$hit } }
    elseif ($tp[0] -like "intel__shengli_banner*") { if ($hits.Count -gt 0) { $lastIntel = Get-Date; $intelHasMore = $true; $rep += ,@(450, 1480) } }
    elseif ($tp[0] -like "intel__qianwangchakan*" -or $tp[0] -like "intel__world_*" -or $tp[0] -like "intel__duizhan_zhandou*") {
      if ($tp[0] -like "intel__world_chuzheng*" -and ((Get-Date) - $lastSkipMarch).TotalSeconds -lt 25) { continue }
      foreach ($hit in $hits) {
        $sat = 0
        foreach ($pt in @(@($hit[0], [Math]::Max(0, $hit[1] - 20)), @([Math]::Max(0, $hit[0] - 75), $hit[1]), @([Math]::Min(899, $hit[0] + 75), $hit[1]))) {
          $pIn = $bmp.GetPixel($pt[0], $pt[1])
          $s = [Math]::Max($pIn.R, [Math]::Max($pIn.G, $pIn.B)) - [Math]::Min($pIn.R, [Math]::Min($pIn.G, $pIn.B))
          if ($s -gt $sat) { $sat = $s }
        }
        if ($sat -gt 60) { $lastIntel = Get-Date; $rep += ,$hit }
      }
    }
    elseif ($tp[0] -like "intel__march_chuzheng_btn*") {
      if ($hits.Count -gt 0 -and $hits[0][1] -gt 1400) {
        $isMarchScreen = $true; $sh = "MARCH"; $lastIntel = Get-Date
      }
    }
    elseif ($tp[0] -like "meta__qingbao_map*") { if ($hits.Count -gt 0) { $isIntelMap = $true; $lastIntel = Get-Date } }
    elseif ($tp[0] -like "meta__beibao_zhuangbei_tab*") { if ($hits.Count -gt 0 -and $hits[0][1] -lt 200) { $isBag = $true; $isEquipTab = $true } }
    elseif ($tp[0] -like "meta__zhuangbeixiangqing*") { if ($hits.Count -gt 0 -and $hits[0][1] -lt 420) { $isEquipDetail = $true } }
    elseif ($tp[0] -like "meta__zhuanjingduanzao_title*") { if ($hits.Count -gt 0 -and $hits[0][1] -lt 420) { $isMasteryForge = $true } }
    elseif ($tp[0] -like "meta__beibao_title*") { if ($hits.Count -gt 0 -and $hits[0][1] -lt 100) { $isBag = $true } }
    elseif ($tp[0] -like "meta__binggongchang*") { if ($hits.Count -gt 0) { $isBag = $true; $isFoundry = $true } }
    elseif ($tp[0] -like "meta__beibao*" -or $tp[0] -like "meta__zuiqiangwangguo*" -or $tp[0] -like "meta__rili*" -or $tp[0] -like "meta__yingxiongdiantang*" -or $tp[0] -like "meta__lianmenglingdi*") { if ($hits.Count -gt 0) { $isBag = $true } }
    elseif ($tp[0] -like "meta__liansairenwu*") { if ($hits.Count -gt 0) { $isLeagueTask = $true } }
    elseif ($tp[0] -like "meta__yingxiongliebiao*") { if ($hits.Count -gt 0) { $isHeroList = $true } }
    elseif ($tp[0] -like "meta__yingxiongxiangqing*") { if ($hits.Count -gt 0) { $isHeroDetail = $true } }
    elseif ($tp[0] -like "meta__shengxingyulan*") { if ($hits.Count -gt 0 -and $hits[0][1] -lt 180) { $isStarUp = $true } }
    elseif ($tp[0] -like "meta__chongwujineng*") { if ($hits.Count -gt 0) { $isPetSkill = $true; $lastPet = Get-Date } }
    elseif ($tp[0] -like "u_chongwu_zhongwubanyun*") { if ($hits.Count -gt 0) { $hasPetOx = $true } }
    elseif ($tp[0] -like "meta__lianmeng*") { if ($hits.Count -gt 0) { $isAllianceMenu = $true } }
    elseif ($tp[0] -like "meta__lingzhuzhiling*") { if ($hits.Count -gt 0) { $isChiefDecree = $true; $lastDecree = Get-Date; $px = $bmp.GetPixel(368, 294); if ($px.R -gt 220 -and $px.R -gt $px.G + 120) { $dots += ,@(368, 294) } } }
    elseif ($tp[0] -like "meta__xunbaowancheng*") { if ($hits.Count -gt 0) { $btns += ,@(450, 960) } }
    elseif ($tp[0] -like "meta__minyixinjian*") { if ($hits.Count -gt 0) { $btns += ,@(450, 1080) } }
    elseif ($tp[0] -like "meta__wujindelvtu*") {
      if ($hits.Count -gt 0) {
        for ($gy = 850; $gy -lt 1550; $gy += 8) {
          $p1 = $bmp.GetPixel(190, $gy); $p2 = $bmp.GetPixel(310, $gy)
          if ($p1.R -gt 225 -and $p1.G -gt 205 -and $p1.B -gt 125 -and $p2.R -gt 225 -and $p2.G -gt 205 -and $p2.B -gt 125) {
            $rep += ,@(250, [Math]::Min(1550, $gy + 35)); break
          }
        }
      }
    }
    elseif ($tp[0] -like "j_tech_donate_meat*") {
      foreach ($hit in $hits) {
        $px = $bmp.GetPixel([Math]::Min(899,[Math]::Max(0,$hit[0]-100)), [Math]::Min(1599,[Math]::Max(0,$hit[1]-15)))
        if ($px.B -gt 200 -and $px.B -gt $px.R + 80) { $rep += ,$hit }
      }
    }
    elseif ($tp[0] -like "a_return_city*") {
      foreach ($hit in $hits) { $returnCityHits += ,$hit }
    }
    elseif ($tp[0] -like "z_kelinqu_chest*") {
      foreach ($hit in $hits) {
        $pxZ = $bmp.GetPixel([Math]::Min(899, $hit[0] + 22), [Math]::Max(0, $hit[1] - 25))
        if ($pxZ.R -gt 200 -and $pxZ.G -lt 80) { $btns += ,$hit }
      }
    }
    elseif ($tp[0] -like "*__rep*") { foreach ($hit in $hits) { $rep += ,$hit } }
    elseif ($tp[0] -like "g_event_excl*" -or $tp[0] -like "h_event_excl*") { foreach ($hit in $hits) { $exclHits += ,$hit } }
    else { foreach ($hit in $hits) { $btns += ,$hit } }
  }
  if ($isMain) {
    $sh = "MAIN"
    $subSteps = 0
    foreach ($tk in @($tries.Keys)) { if ($tk -notlike "MAIN|*" -and $tk -notlike "BMAIN|*" -and $tk -notlike "SIDEBAR_P*" -and $tk -notlike "BSIDEBAR_P*" -and $tk -notlike "BPTREAS|*" -and $tk -ne "BAG_EQUIP_CHECK") { $tries.Remove($tk) } }
  } else {
    $pBL = $bmp.GetPixel(80, 850); $pBR = $bmp.GetPixel(820, 850)
    if ($pBL.R -gt 20 -and $pBL.R -lt 50 -and $pBL.G -gt 70 -and $pBL.G -lt 100 -and $pBL.B -gt 125 -and $pBL.B -lt 165 -and $pBR.R -gt 20 -and $pBR.R -lt 50 -and $pBR.G -gt 70 -and $pBR.G -lt 100 -and $pBR.B -gt 125 -and $pBR.B -lt 165) {
      $darkB = 0; $lightB = 0
      foreach ($ptB in @(@(200,900), @(700,900), @(200,1180), @(700,1180))) {
        $pInB = $bmp.GetPixel($ptB[0], $ptB[1])
        if ($pInB.R -lt 55 -and $pInB.G -gt 75 -and $pInB.G -lt 125 -and $pInB.B -gt 135 -and ($pInB.B - $pInB.R) -gt 90) { $darkB++ }
        if ($pInB.R -gt 160 -and $pInB.G -gt 200 -and $pInB.B -gt 230) { $lightB++ }
      }
      if ($darkB -eq 4) { $rep += ,@(450, 1000) }
      elseif ($lightB -ge 2 -and $btns.Count -eq 0) { $isPetSearching = $true; $sh = "PSEARCH" }
    }
    # Check mini-game pause screen ('Leave' at 325,765 / 'Continue' at 610,765 on dark navy background)
    $pNv1 = $bmp.GetPixel(100, 200); $pNv2 = $bmp.GetPixel(800, 200); $pNvBtn = $bmp.GetPixel(575, 765)
    if ($pNv1.R -lt 30 -and $pNv1.G -lt 45 -and $pNv1.B -gt 45 -and $pNv1.B -lt 85 -and $pNv2.R -lt 30 -and $pNv2.B -gt 45 -and $pNv2.B -lt 85 -and $pNvBtn.B -gt 130 -and $pNvBtn.B -gt $pNvBtn.R + 60) {
      if ($tries.ContainsKey("DIG_STEPS") -and $tries["DIG_STEPS"] -ge 25) { $rep += ,@(325, 765) }
      else { $rep += ,@(610, 765) }
    }
    # Check Truck Escort Dispatch popup ('Escort' / 'Invite Depart' blue button at 495,1290 on lavender panel)
    $pHcL = $bmp.GetPixel(150, 1290); $pHcR = $bmp.GetPixel(700, 1290); $pHcB1 = $bmp.GetPixel(350, 1290); $pHcB2 = $bmp.GetPixel(600, 1290); $pHcHdr = $bmp.GetPixel(200, 960)
    if ($pHcL.R -gt 195 -and $pHcL.G -gt 200 -and $pHcL.B -gt 225 -and $pHcR.R -gt 195 -and $pHcR.G -gt 200 -and $pHcR.B -gt 225 -and $pHcB1.B -gt 210 -and $pHcB1.G -gt 140 -and $pHcB1.R -lt 100 -and $pHcB2.B -gt 210 -and $pHcB2.G -gt 140 -and $pHcB2.R -lt 100 -and $pHcHdr.R -gt 130 -and $pHcHdr.R -lt 175 -and $pHcHdr.B -gt 170) {
      $isBag = $true; $isChanggui = $false; $sh = "TRUCK_POP"; $btns += ,@(495, 1290)
    }
  }
  foreach ($hit in $exclHits) {
    if ($hit[1] -lt 220 -and $tries.ContainsKey("ACT_TAB_SWIPE") -and $tries["ACT_TAB_SWIPE"] -gt 0) { continue }
    if ($isFoundry -and $hit[0] -lt 150) { $btns += ,$hit }
    elseif (-not $isBag -and -not $isHeroList -and -not $isHeroDetail -and -not $isStarUp -and -not $isMain -and $hit[0] -lt 150) { $btns += ,$hit }
  }
  if ($isIntelMap) {
    $sh = "INTEL"
    $tries.Remove("MARCH_AVG")
    $tries.Remove("MARCH_GO")
    foreach ($tk in @($tries.Keys)) { if ($tk -like "BSUB|*") { $tries.Remove($tk) } }
    # Direct pixel check for green 'One-Click Claim' button at bottom (450, 1510)
    $pxIC = $bmp.GetPixel(360, 1510)
    if ($pxIC.G -gt 160 -and $pxIC.G -gt $pxIC.R + 50) { $rep += ,@(450, 1510) }
    $intelCands = @()
    for ($gy = 230; $gy -le 1180; $gy += 30) {
      for ($gx = 70; $gx -le 830; $gx += 30) {
        $cnt = 0
        for ($dy = -16; $dy -le 16; $dy += 4) {
          for ($dx = -16; $dx -le 16; $dx += 4) {
            $p = $bmp.GetPixel($gx + $dx, $gy + $dy)
            $isGold = ($p.R -gt 215 -and $p.G -gt 125 -and $p.G -lt 195 -and $p.B -lt 55)
            $isPurp = (($p.R -gt 130 -and $p.B -gt 170 -and $p.G -lt 110 -and ($p.R - $p.G) -gt 35 -and ($p.B - $p.G) -gt 75) -or ($p.G -lt 20 -and $p.R -gt 50 -and $p.B -gt 65))
            $isBlue = (($p.R -lt 80 -and $p.G -gt 135 -and $p.B -gt 225 -and ($p.B - $p.R) -gt 150) -or ($p.R -lt 30 -and $p.G -gt 55 -and $p.G -lt 75 -and $p.B -gt 135))
            if ($isGold -or $isPurp -or $isBlue) { $cnt++ }
          }
        }
        if ($cnt -ge 10) { $intelCands += ,@($gx, $gy, $cnt) }
      }
    }
    $intelIcons = @()
    foreach ($c in ($intelCands | Sort-Object { -$_[2] })) {
      $dup = $false
      foreach ($e in $intelIcons) { if ([Math]::Abs($e[0]-$c[0]) -lt 95 -and [Math]::Abs($e[1]-$c[1]) -lt 95) { $dup = $true; break } }
      if (-not $dup) { $intelIcons += ,@($c[0], $c[1]) }
    }
    $untriedIntel = 0
    foreach ($ic in $intelIcons) {
      $btns += ,$ic
      $ik = "BINTEL|{0}|{1}" -f [int]($ic[0]/120), [int]($ic[1]/120)
      if (-not $tries.ContainsKey($ik) -or $tries[$ik] -lt 1) { $untriedIntel++ }
    }
    $intelHasMore = ($untriedIntel -gt 1)
  }
  if ($isPetTreasure -and -not $isPetSearching -and -not $isPetAllyShare) {
    $sh = "PTREAS"
    # Check green checkmark on completed chests first (y=280..1250, x=120..800)
    for ($gy = 280; $gy -le 1250; $gy += 8) {
      for ($gx = 120; $gx -le 800; $gx += 8) {
        $pG = $bmp.GetPixel($gx, $gy)
        if ($pG.G -gt 215 -and ($pG.G - $pG.R) -gt 80 -and ($pG.G - $pG.B) -gt 100) {
          $cx = [Math]::Max(50, $gx - 35); $cy = [Math]::Min(1550, $gy + 30)
          $dup = $false
          foreach ($e in $btns) { if ([Math]::Abs($e[0]-$cx) -lt 110 -and [Math]::Abs($e[1]-$cy) -lt 110) { $dup = $true; break } }
          if (-not $dup) { $btns += ,@($cx, $cy) }
        }
      }
    }
    # Check red dot on bottom-right 'Alliance Treasure' (790, 1500)
    $pPA = $bmp.GetPixel(832, 1456)
    if ($pPA.R -gt 200 -and $pPA.G -lt 80 -and $pPA.B -lt 80) { $btns += ,@(790, 1500) }
    # Check if 'Remaining Pet Treasure Attempts Today : 0' (hollow 0 at 596, 166)
    $pZ_L = $bmp.GetPixel(590, 166); $pZ_R = $bmp.GetPixel(602, 166)
    $pZ_T = $bmp.GetPixel(596, 158); $pZ_B = $bmp.GetPixel(596, 176); $pZ_C = $bmp.GetPixel(596, 166)
    $isZeroPetLeft = ($pZ_L.R -gt 200 -and $pZ_R.R -gt 200 -and $pZ_T.R -gt 200 -and $pZ_B.R -gt 200 -and $pZ_C.R -lt 130)
    if (-not $isZeroPetLeft) {
      $pins = @()
      for ($gy = 330; $gy -le 1220; $gy += 30) {
        for ($gx = 120; $gx -le 780; $gx += 30) {
          $satCnt = 0; $darkCnt = 0; $whiteCnt = 0
          for ($dy = -45; $dy -le 45; $dy += 9) {
            for ($dx = -45; $dx -le 45; $dx += 9) {
              $p = $bmp.GetPixel($gx+$dx, $gy+$dy)
              $mx = [Math]::Max($p.R, [Math]::Max($p.G, $p.B))
              $mn = [Math]::Min($p.R, [Math]::Min($p.G, $p.B))
              if ($mx - $mn -gt 80) { $satCnt++ }
              if ($mx -lt 115) { $darkCnt++ }
              if ($mn -gt 235) { $whiteCnt++ }
            }
          }
          if ($satCnt -ge 15 -and $darkCnt -ge 3 -and $whiteCnt -ge 5) {
            $dup = $false
            foreach ($e in ($btns + $pins)) { if ([Math]::Abs($e[0]-$gx) -lt 140 -and [Math]::Abs($e[1]-$gy) -lt 140) { $dup = $true; break } }
            if (-not $dup) { $pins += ,@($gx, $gy) }
          }
        }
      }
      foreach ($pn in $pins) { $btns += ,$pn }
    }
  }
  if ($isMasteryForge) {
    $isEquipDetail = $false; $isEquipTab = $false; $isBag = $false; $sh = "MFORGE"
    $redCnt = 0; $greenPlus = 0
    for ($gy = 1060; $gy -le 1145; $gy += 2) {
      for ($gx = 350; $gx -le 550; $gx += 2) {
        $p = $bmp.GetPixel($gx, $gy)
        if ($gy -ge 1115 -and $gx -le 470 -and $p.R -gt 200 -and $p.G -lt 90 -and $p.B -lt 90) { $redCnt++ }
        if ($gx -ge 480 -and $gy -le 1110 -and $p.G -gt 180 -and $p.R -lt 120 -and $p.B -lt 100) { $greenPlus++ }
      }
    }
    $px = $bmp.GetPixel(380, 1205)
    if ($redCnt -le 5 -and $greenPlus -le 50 -and $px.B -gt 180 -and $px.B -gt $px.R + 60) { $rep += ,@(450, 1205) }
  } elseif ($isEquipDetail) {
    $isEquipTab = $false; $isBag = $false; $sh = "EDET"; $subSteps = 0
  } elseif ($isEquipTab) {
    foreach ($tk in @($tries.Keys)) { if ($tk -like "EDET|*" -or $tk -like "BMFORGE|*") { $tries.Remove($tk) } }
  }
  if ($isHeroDetail) {
    $isStarUp = $false; $isHeroList = $false; $sh = "HDET"
  } elseif ($isStarUp) {
    $isHeroList = $false; $sh = "STAR"
    $px = $bmp.GetPixel(400, 1465)
    if ($px.B -gt 180 -and $px.B -gt $px.R + 60) { $btns += ,@(500, 1465) }
  } elseif ($isHeroList) {
    $lastHero = Get-Date
    foreach ($tk in @($tries.Keys)) { if ($tk -like "HDET|*" -or $tk -like "BHDET|*" -or $tk -like "STAR|*" -or $tk -like "BSTAR|*") { $tries.Remove($tk) } }
  }
  if ($isPetSkill) {
    $sh = "PET"; $btns = @()
    # Check 4 economy/stamina/treasure pet skills: Wolf (365,385), MuskOx (550,385), Tapir (735,385), TitanRoc (365,595)
    $petSlots = @(
      @(365, 385, 330, 420, 415, 445, 310, 360, 420, 400),
      @(550, 385, 515, 605, 415, 445, 495, 360, 605, 400),
      @(735, 385, 700, 790, 415, 445, 680, 360, 790, 400),
      @(365, 595, 330, 420, 625, 655, 310, 570, 420, 610)
    )
    foreach ($ps in $petSlots) {
      $wCnt = 0; $gCnt = 0
      for ($py = $ps[4]; $py -le $ps[5]; $py += 2) {
        for ($pxx = $ps[2]; $pxx -le $ps[3]; $pxx += 2) {
          $c = $bmp.GetPixel($pxx, $py)
          if ($c.R -gt 215 -and $c.G -gt 215 -and $c.B -gt 215) { $wCnt++ }
        }
      }
      for ($py = $ps[7]; $py -le $ps[9]; $py += 2) {
        for ($pxx = $ps[6]; $pxx -le $ps[8]; $pxx += 2) {
          $c = $bmp.GetPixel($pxx, $py)
          if ($c.G -gt 200 -and $c.R -lt 100 -and $c.B -lt 100) { $gCnt++ }
        }
      }
      if ($wCnt -ge 15 -and $gCnt -lt 5) {
        $btns += ,@($ps[0], $ps[1])
      }
    }
    $pxU = $bmp.GetPixel(380, 1365)
    if ($pxU.B -gt 180 -and $pxU.B -gt $pxU.R + 60) { $btns += ,@(450, 1365) }
    $pxU2 = $bmp.GetPixel(380, 1323)
    if ($pxU2.B -gt 180 -and $pxU2.B -gt $pxU2.R + 60) { $btns += ,@(450, 1323) }
  }
  if ($isVipLoginPopup) { $sh = "VIPLOGIN" }
  elseif ($isBankPopup) { $sh = "BANKPOP" }
  elseif ($isAllianceMobilization) { $sh = "AMOB" }
  if ($isDailyDeal) { foreach ($hit in $dealFreeHits) { $btns += ,$hit } }
  # Evaluate return_city ONLY after all intel/world action templates have been checked!
  if ($returnCityHits.Count -gt 0 -and $rep.Count -eq 0 -and -not $isLeftSidebar -and -not $isHealPopup -and -not $isCarnivalPopup -and -not $isIsland) {
    $intelRedDot = $false
    foreach ($d in $dots) { if ($d[0] -gt 800 -and $d[1] -gt 1015 -and $d[1] -lt 1075) { $intelRedDot = $true; break } }
    foreach ($hit in $returnCityHits) {
      if (($intelRedDot -and ((Get-Date) - $lastSkipMarch).TotalSeconds -ge 25) -or ($intelHasMore -and ((Get-Date) - $lastIntel).TotalSeconds -lt 45)) { $rep += ,@(825, 1075) }
      else { $rep += ,$hit }
    }
  }
  foreach ($dn in $denyList) {
    if (($isHeroDetail -or $isStarUp) -and $dn -like "deny__lianmengzhanzheng*") { continue }
    if ($dn -like "deny__quanbuchehui*" -and ($isMarchScreen -or ((Get-Date) - $lastIntel).TotalSeconds -lt 45)) {
      $isMarchScreen = $true; $sh = "MARCH"; $lastIntel = Get-Date
      continue
    }
    $denied = $true; Log ("{0:D3} DENY screen ({1}) -> BACK" -f $step, $dn)
  }
  if ($isMarchScreen -and -not $denied) {
    $redWarn = 0
    for ($my = 735; $my -le 780; $my += 2) {
      for ($mx = 320; $mx -le 580; $mx += 2) {
        $pm = $bmp.GetPixel($mx, $my)
        if ($pm.R -gt 190 -and $pm.G -lt 110 -and $pm.B -lt 110) { $redWarn++ }
      }
    }
    if ($redWarn -gt 10) {
      if (-not $tries.ContainsKey("MARCH_AVG")) {
        $tries["MARCH_AVG"] = 1
        $rep += ,@(275, 1515)
      } else {
        $lastSkipMarch = Get-Date
        $denied = $true
        Log ("{0:D3} MARCH power too low (redWarn={1}) -> skip & BACK" -f $step, $redWarn)
      }
    } else {
      if (-not $tries.ContainsKey("MARCH_GO")) {
        $tries["MARCH_GO"] = 1
        $rep += ,@(735, 1510)
      } elseif ($tries["MARCH_GO"] -eq 1) {
        $tries["MARCH_GO"] = 2
        $rep += ,@(275, 1515)
      } elseif ($tries["MARCH_GO"] -eq 2) {
        $tries["MARCH_GO"] = 3
        $rep += ,@(735, 1510)
      } else {
        $intelHasMore = $false
        $lastSkipMarch = Get-Date
        $denied = $true
        Log ("{0:D3} MARCH queue full or blocked -> BACK" -f $step)
      }
    }
  }
  [Wos]::SaveSmall($bmp, (Join-Path $shotDir ("{0:D3}.jpg" -f $step)))
  if ($denied) { $bmp.Dispose(); Back; Start-Sleep -Milliseconds 800; continue }
  if ($rep.Count -gt 0) { if ($isTrek) { $tries["TREK_WAIT"] = 0 }; $bmp.Dispose(); $r0 = $rep[0]; $subSteps = 0; Log ("{0:D3} REPEAT TAP {1},{2}" -f $step, $r0[0], $r0[1]); Tap $r0[0] $r0[1]; if ($r0[0] -gt 780 -and $r0[1] -gt 1460) { Start-Sleep -Milliseconds 2200 } else { Start-Sleep -Milliseconds 700 }; continue }
  if (-not $isBag -and -not $isHeroList -and -not $isEquipDetail -and -not $isMasteryForge -and -not $isStarUp -and -not $isPetSkill -and -not $isVipLoginPopup -and -not $isBankPopup -and -not $isIntelMap -and -not $isLeftSidebar -and -not $isPetTreasure -and -not $isPetSearching -and -not $isIsland -and -not $isIslandShop -and -not $isHealPopup) {
    $gBtns = @()
    foreach ($hit in [Wos]::Buttons($bmp)) {
      if ($isHeroDetail -and $hit[1] -gt 1430) { continue }
      $dup = $false; foreach ($e in $btns) { if ([Math]::Abs($e[0]-$hit[0]) -lt 90 -and [Math]::Abs($e[1]-$hit[1]) -lt 50) { $dup = $true } }
      if (-not $dup) { $gBtns += ,$hit }
    }
    # Sort green buttons from bottom to top (so bottom 'One-Click Claim' is tapped first!) and prepend to $btns
    $gBtns = @($gBtns | Sort-Object { -$_[1] })
    if ($gBtns.Count -gt 0) { $btns = $gBtns + $btns }
  }
  if ($btns.Count -gt 0) { $subSteps = 0 }
  elseif (-not $isMain -and -not $isTrek) {
    $subSteps++
    if ($subSteps -ge 6) {
      $bmp.Dispose()
      Log ("{0:D3} sub-screen max steps ({1}) -> BACK" -f $step, $subSteps)
      if ($subSteps -ge 9) { Tap 450 50; Start-Sleep -Milliseconds 600; $subSteps = 0 }
      Back; Start-Sleep -Milliseconds 800; continue
    }
  }
  $todo = @()
  $maxBtnTries = if ($sh -eq "PET" -or $sh -eq "HDET" -or $sh -eq "INTEL" -or $sh -eq "VIPLOGIN" -or $sh -eq "BANKPOP" -or $sh -eq "BANKTAB" -or $sh -eq "AMOB" -or $sh -eq "PTREAS" -or $sh -eq "PALLY" -or $sh -like "SIDEBAR*" -or $sh -eq "DEEPEARTH" -or $sh -eq "HEAL" -or $sh -eq "ISLAND" -or $sh -eq "TREK") { 1 } else { 2 }
  foreach ($d in $btns) {
    $div = if ($sh -eq "INTEL") { 120 } elseif ($sh -like "SIDEBAR*" -or $sh -eq "PTREAS") { 95 } else { 35 }
    $k = if ($sh -like "SIDEBAR*" -and $d[0] -eq 505) { "BSIDEBAR_P_TREE" } elseif ($sh -like "SIDEBAR*" -and $d[0] -eq 545) { "BSIDEBAR_P_TREK" } else { "B{0}|{1}|{2}" -f $sh, [int]($d[0]/$div), [int]($d[1]/$div) }
    if (-not $tries.ContainsKey($k)) { $tries[$k] = 0 }
    if ($tries[$k] -lt $maxBtnTries) { $todo += ,@(($d[0]+14), ($d[1]-14), $k) }
  }
  foreach ($d in $dots) {
    if ($isMasteryForge -or $isStarUp -or $isPetSkill -or $isLeagueTask -or $isVipLoginPopup -or $isBankPopup -or $isIntelMap -or $isPetTreasure -or $isPetSearching -or $isPetAllyShare -or $isHealPopup -or $isCarnivalPopup -or $isMarchScreen -or $isTrek -or $isIsland) { continue }
    if ($isLeftSidebar) {
      if (-not ($d[0] -ge 490 -and $d[0] -le 615 -and $d[1] -ge 380 -and $d[1] -le 1080)) { continue }
      $dupBtn = $false
      foreach ($b in $btns) { if ([Math]::Abs($b[1] - $d[1]) -lt 45) { $dupBtn = $true; break } }
      if ($dupBtn) { continue }
      $isOrangeHammer = $false
      for ($ix = 35; $ix -le 85; $ix += 10) {
        $pLIcon = $bmp.GetPixel($ix, [Math]::Min(1599, $d[1] + 15))
        if ($pLIcon.R -gt 185 -and $pLIcon.B -lt 75) { $isOrangeHammer = $true; break }
      }
      if ($isOrangeHammer) { continue }   # skip orange hammer icon ('Queue 2 Idle')
    }
    if (($isChanggui -or $isChaozhi) -and $d[1] -gt 154 -and $d[1] -lt 220) { continue }
    if ($isDailyDeal -and $d[1] -gt 230) { continue }
    if ($isAllianceMobilization -and $d[1] -gt 380 -and $d[1] -lt 900) { continue }
    if ($isIsland -and -not ($d[0] -gt 770 -and $d[1] -gt 1280 -and $d[1] -lt 1420)) { continue }
    if ($isIslandShop -and $d[1] -gt 260) { continue }
    if ($isVipPage -and $d[1] -gt 880) { continue }
    if ($isWeeklyCard -and $d[1] -lt 750 -and $d[1] -gt 200) { continue }
    if ($isEquipDetail) {
      if (-not ($d[0] -gt 350 -and $d[0] -lt 460 -and $d[1] -gt 1080 -and $d[1] -lt 1160)) { continue }
      $subSteps = 0
    }
    if ($isBag -and $d[1] -ge 200) { continue }
    if ($isFoundry -and $d[0] -gt 430) { continue }
    if ($isHeroDetail -and -not (($d[0] -gt 750 -and $d[1] -gt 1000 -and $d[1] -lt 1120) -or ($d[0] -gt 750 -and $d[1] -gt 1470) -or ($btns.Count -eq 0 -and $d[1] -gt 180 -and $d[1] -lt 450 -and (($d[0] -gt 180 -and $d[0] -lt 250) -or $d[0] -gt 800)))) { continue }
    if ($isHeroList -and -not ($d[1] -gt 140 -and $d[1] -lt 1380 -and $d[0] -ge 200 -and (($d[0] - 200) % 208) -lt 52)) { continue }
    if ($isAllianceMenu -and -not (($d[0] -gt 750 -and $d[1] -gt 730 -and $d[1] -lt 1360) -or ($d[0] -gt 380 -and $d[0] -lt 460 -and $d[1] -gt 890 -and $d[1] -lt 960))) { continue }
    if ($isMain -and $d[0] -gt 775 -and $d[1] -gt 480 -and $d[1] -lt 1010) { continue }   # paid artisan trove / right-edge building roof flag / war alert icon on main city
    if ($isMain -and $d[0] -gt 775 -and $d[1] -gt 1290 -and $d[1] -lt 1440) { continue }   # 3D red building roof behind mail icon
    if ($isMain -and $d[0] -lt 130 -and $d[1] -lt 120) { continue }   # avatar icon
    if ($isChiefDecree -and $d[0] -gt 500 -and $d[1] -gt 600 -and $d[1] -lt 850) { continue }   # in chief decree, skip Rush Job when idle
    if ($isMain -and $d[0] -gt 800 -and $d[1] -gt 130 -and $d[1] -lt 210 -and ((Get-Date) - $lastChanggui).TotalMinutes -lt 15) { continue }   # regular events icon (check every 15 min)
    if ($isMain -and $d[0] -gt 800 -and $d[1] -gt 230 -and $d[1] -lt 340 -and ((Get-Date) - $lastChaozhi).TotalMinutes -lt 15) { continue }   # value events icon (check every 15 min)
    if ($isMain -and $d[0] -gt 800 -and $d[1] -gt 350 -and $d[1] -lt 460 -and ((Get-Date) - $lastLeague).TotalMinutes -lt 15) { continue }   # league trophy icon (check every 15 min)
    if ($isMain -and $d[0] -gt 800 -and $d[1] -gt 1000 -and $d[1] -lt 1130 -and ((Get-Date) - $lastPet).TotalMinutes -lt 30) { continue }   # pet skill icon (check every 30 min)
    if ($isMain -and $d[0] -gt 800 -and $d[1] -ge 1130 -and $d[1] -lt 1230 -and ((Get-Date) - $lastDecree).TotalMinutes -lt 30) { continue }   # chief decree icon (check every 30 min)
    if ($isMain -and $d[0] -gt 820 -and $d[1] -lt 120 -and ((Get-Date) - $lastStore).TotalMinutes -lt 30) { continue }   # top-right store daily deal (check every 30 min)
    if ($isMain -and $d[0] -lt 80 -and $d[1] -gt 580 -and $d[1] -lt 720 -and ((Get-Date) - $lastSidebar).TotalMinutes -lt 15 -and -not $sidebarHasMore) { continue }   # left queue sidebar toggle (check every 15 min)
    if ($isMain -and $d[0] -gt 460 -and $d[0] -lt 600 -and $d[1] -gt 1440) { continue }   # bottom nav shop
    if ($isMain -and $d[0] -lt 775 -and $d[1] -gt 110 -and $d[1] -lt 1470 -and -not ($d[0] -lt 80 -and $d[1] -gt 580 -and $d[1] -lt 720) -and -not ($d[0] -gt 65 -and $d[0] -lt 100 -and $d[1] -gt 1275 -and $d[1] -lt 1305) -and -not ($d[0] -gt 715 -and $d[0] -lt 760 -and $d[1] -gt 255 -and $d[1] -lt 284)) { continue }   # allow left queue sidebar toggle (x<80, y=580..720), skip 3D city lava/buildings
    if ($isMain -and $d[0] -lt 100 -and $d[1] -gt 1350 -and $d[1] -lt 1450) { continue }   # alliance notice banner icon
    if ($isMain -and $d[0] -gt 150 -and $d[0] -lt 310 -and $d[1] -gt 1440 -and ((Get-Date) - $lastHero).TotalMinutes -lt 30) { continue }   # bottom nav hero list (check every 30 min)
    $divD = if ($sh -like "SIDEBAR*") { 95 } else { 40 }
    $k = if ($isHeroDetail -and $d[0] -gt 750 -and $d[1] -gt 1470) { "HDET|EQUIP_TAB" } else { "{0}|{1}|{2}" -f $sh, [int]($d[0]/$divD), [int]($d[1]/$divD) }
    if (-not $tries.ContainsKey($k)) { $tries[$k] = 0 }
    if ($tries[$k] -lt 1) { $todo += ,@($d[0], $d[1], $k) }
  }
  $bmp.Dispose()
  if ($todo.Count -gt 0) {
    if ($isTrek) { $tries["TREK_WAIT"] = 0 }
    $t = $todo[0]; $tries[$t[2]]++
    $tx = [Math]::Max(5, $t[0] - 14); $ty = $t[1] + 14
    if ($isMain -and $tx -lt 80 -and $ty -gt 580 -and $ty -lt 740) { $lastSidebar = Get-Date }
    if ($isLeftSidebar) { $sidebarHasMore = $true; $tries.Remove("MAIN|0|15"); $tries.Remove("MAIN|0|16"); $tries.Remove("MAIN|0|17") }
    if ($isMain -and $tx -gt 780 -and $ty -gt 130 -and $ty -lt 210) { $lastChanggui = Get-Date }
    if ($isMain -and $tx -gt 780 -and $ty -gt 230 -and $ty -lt 340) { $lastChaozhi = Get-Date }
    if ($isMain -and $tx -gt 780 -and $ty -gt 350 -and $ty -lt 460) { $lastLeague = Get-Date }
    if ($isMain -and $tx -gt 780 -and $ty -gt 1000 -and $ty -lt 1130) { $lastPet = Get-Date }
    if ($isMain -and $tx -gt 780 -and $ty -ge 1130 -and $ty -lt 1230) { $lastDecree = Get-Date }
    if ($isMain -and $tx -gt 800 -and $ty -lt 120) { $lastStore = Get-Date }
    if (-not $isMain -and $tx -gt 410 -and $tx -lt 485 -and $ty -gt 1100 -and $ty -lt 1150) { $lastDecree = [datetime]::MinValue; $tries.Remove("MAIN|21|29"); $tries.Remove("MAIN|22|29") }
    if ($isMain -and $tx -gt 150 -and $tx -lt 310 -and $ty -gt 1440) { $lastHero = Get-Date }
    Log ("{0:D3} main={1} claim={6} dots={2} todo={3} TAP {4},{5}" -f $step, $isMain, $dots.Count, $todo.Count, $tx, $ty, $btns.Count)
    Tap $tx $ty; $taps++; $idleMain = 0; $backs = 0
    if (-not $isMain -and $tx -gt 410 -and $tx -lt 485 -and $ty -gt 1100 -and $ty -lt 1150) { Start-Sleep -Milliseconds 2200 } else { Start-Sleep -Milliseconds 900 }
  } elseif ($isMain) {
    if ($sidebarHasMore) {
      $idleMain = 0
      Log ("{0:D3} main -> re-open Left Sidebar (22,648) for remaining items" -f $step)
      Tap 22 648; Start-Sleep -Milliseconds 900; continue
    }
    # Every 15 minutes (including on startup), proactively switch to World Map (830, 1520) to check and clear Intel missions!
    if (((Get-Date) - $lastIntel).TotalMinutes -ge 15) {
      $lastIntel = Get-Date; $intelHasMore = $true; $idleMain = 0
      Log ("{0:D3} main -> switch to World Map (830,1520) for Intel check" -f $step)
      Tap 830 1520; Start-Sleep -Milliseconds 2500; continue
    }
    $idleMain++
    Log ("{0:D3} main, no new dots (idle {1})" -f $step, $idleMain)
    if ($idleMain -ge 2) { Log "round clear, wait 60s"; Start-Sleep -Seconds 60; $tries = @{}; $idleMain = 0; continue }
    Start-Sleep -Milliseconds 1500
  } else {
    $backs++
    if ($isPetSearching) { Log ("{0:D3} pet searching popup -> BACK" -f $step); Back; Start-Sleep -Milliseconds 800; $backs = 0; $subSteps = 0; continue }
    if ($isPetAllyShare) { Log ("{0:D3} pet ally share done -> TAP 825,195" -f $step); Tap 825 195; Start-Sleep -Milliseconds 800; $backs = 0; continue }
    if ($isHealPopup) { Log ("{0:D3} heal popup done -> TAP 828,300" -f $step); Tap 828 300; Start-Sleep -Milliseconds 800; $backs = 0; continue }
    if ($isCarnivalPopup) { Log ("{0:D3} carnival popup done -> TAP 845,230" -f $step); Tap 845 230; Start-Sleep -Milliseconds 800; $backs = 0; continue }
    if ($isIsland) { Log ("{0:D3} island done -> TAP 832,1528" -f $step); Tap 832 1528; Start-Sleep -Milliseconds 2200; $backs = 0; continue }
    if ($isTrek) {
      if (-not $tries.ContainsKey("TREK_WAIT")) { $tries["TREK_WAIT"] = 0 }
      if ($tries["TREK_WAIT"] -lt 5) {
        $tries["TREK_WAIT"]++
        $tyTrek = if ($tries["TREK_WAIT"] % 2 -eq 1) { 1300 } else { 1380 }
        Log ("{0:D3} trek advance/wait ({1}/5) -> TAP 450,{2}" -f $step, $tries["TREK_WAIT"], $tyTrek)
        Tap 450 $tyTrek; Start-Sleep -Milliseconds 900; $backs = 0; $subSteps = 0; continue
      } else {
        $lastTrek = Get-Date
        $tries.Remove("TREK_WAIT")
      }
    }
    $intelHasMore = $false
    if ($isLeftSidebar) {
      if (-not $tries.ContainsKey("SIDEBAR_SCROLL")) { $tries["SIDEBAR_SCROLL"] = 0 }
      if ($tries["SIDEBAR_SCROLL"] -lt 2) {
        $tries["SIDEBAR_SCROLL"]++
        Log ("{0:D3} left sidebar scroll down ({1}/2)" -f $step, $tries["SIDEBAR_SCROLL"])
        Swipe 320 900 320 420
        $backs = 0; $subSteps = 0; continue
      } else {
        $sidebarHasMore = $false
        Log ("{0:D3} left sidebar done -> TAP 580,684" -f $step)
        Tap 580 684; Start-Sleep -Milliseconds 800; $backs = 0; $subSteps = 0; continue
      }
    }
    if ($isChanggui -or $isChaozhi) {
      if (-not $tries.ContainsKey("ACT_TAB_SWIPE")) { $tries["ACT_TAB_SWIPE"] = 0 }
      if ($tries["ACT_TAB_SWIPE"] -lt 3) {
        $tries["ACT_TAB_SWIPE"]++
        foreach ($tk in @($tries.Keys)) { if ($tk -like "SUB|*|3" -or $tk -like "SUB|*|4" -or $tk -like "SUB|*|5" -or $tk -like "AMOB|*" -or $tk -like "BAMOB|*" -or $tk -like "BANKTAB|*" -or $tk -like "BBANKTAB|*") { $tries.Remove($tk) } }
        if ($tries["ACT_TAB_SWIPE"] -le 2) {
          Log ("{0:D3} activity top tab swipe left ({1}/3)" -f $step, $tries["ACT_TAB_SWIPE"])
          Swipe 750 170 220 170
        } else {
          Log ("{0:D3} activity top tab swipe right ({1}/3)" -f $step, $tries["ACT_TAB_SWIPE"])
          Swipe 220 170 750 170
        }
        $backs = 0; $subSteps = 0; continue
      } else {
        $tries.Remove("ACT_TAB_SWIPE")
      }
    }
    if ($isVipLoginPopup) { Log ("{0:D3} vip login popup done -> TAP 775,315" -f $step); Tap 775 315; Start-Sleep -Milliseconds 800; continue }
    if ($isMasteryForge) { Log ("{0:D3} mastery forge done -> TAP 772,308" -f $step); Tap 772 308; Start-Sleep -Milliseconds 800; continue }
    if ($isEquipDetail) { Log ("{0:D3} equip detail done -> TAP 775,323" -f $step); Tap 775 323; Start-Sleep -Milliseconds 800; continue }
    if ($isPetSkill) { Log ("{0:D3} pet skill done -> BACK" -f $step); Back; Start-Sleep -Milliseconds 800; continue }
    if ($isChiefDecree) { Log ("{0:D3} chief decree done -> TAP 60,40" -f $step); Tap 60 40; Start-Sleep -Milliseconds 800; continue }
    if ($isHeroList -and (-not $tries.ContainsKey("HERO_SCROLL") -or $tries["HERO_SCROLL"] -lt 2)) {
      if (-not $tries.ContainsKey("HERO_SCROLL")) { $tries["HERO_SCROLL"] = 0 }; $tries["HERO_SCROLL"]++
      foreach ($tk in @($tries.Keys)) { if ($tk -like "SUB|*" -and $tk -notlike "SUB|*|36" -and $tk -notlike "SUB|*|37") { $tries.Remove($tk) } }
      Log ("{0:D3} hero list scroll down ({1}/2)" -f $step, $tries["HERO_SCROLL"])
      Swipe 450 1150 450 400
      $backs = 0; $subSteps = 0; continue
    }
    Log ("{0:D3} no new dots -> BACK ({1})" -f $step, $backs)
    Back; Start-Sleep -Milliseconds 800
    if ($backs -ge 4) { Log "stuck, tap safe header"; Tap 450 50; Start-Sleep -Milliseconds 1000; Back; $backs = 0 }
  }
}
Log ("done: steps={0} taps={1} minutes={2:N1}" -f $step, $taps, ((Get-Date) - $start).TotalMinutes)
