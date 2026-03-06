'use client';

import { formatDateTimeKanji, toKanjiNenkaLabel } from '@/lib/kanji-number';

/**
 * 法要案内ハガキテンプレート（PRD 4.8.2）
 *
 * 通信面・宛名面ともに縦書き（writing-mode: vertical-rl）で表示。
 * 日付・年回は漢数字で表示する。
 *
 * CSS @media print + @page でハガキサイズ（100mm × 148mm）を指定
 */

type PostcardData = {
  // 門徒（宛名面）
  parishionerName: string;
  parishionerAddress: string;
  parishionerPostalCode: string | null;
  // 法要情報（通信面）
  deceasedBuddhistName: string;
  nenkaLabel: string; // 例: 3回忌
  scheduledDate: string;
  scheduledTime?: string | null; // 予定時刻（"HH:mm"、null=未設定）
  // 寺院情報
  templeName: string;
  templeAddress: string;
  templePhone: string;
};

type Props = {
  postcards: PostcardData[];
};

/**
 * 文字列中の半角数字（1〜2桁）に text-combine-upright: all を適用し、
 * 縦書き内で横並び表示にする（住所の番地等に使用）
 */
function wrapNumbers(text: string): React.ReactNode[] {
  const parts = text.split(/(\d+)/);
  return parts.map((part, i) => {
    if (/^\d+$/.test(part) && part.length <= 2) {
      return <span key={i} style={{ textCombineUpright: 'all' as const }}>{part}</span>;
    }
    return <span key={i}>{part}</span>;
  });
}

export function PostcardTemplate({ postcards }: Props) {
  return (
    <>
      {/* 印刷用スタイル */}
      <style>{`
        @media print {
          /* 印刷時はハガキ以外を非表示 */
          body * { visibility: hidden; }
          .postcard-print-area, .postcard-print-area * { visibility: visible; }
          .postcard-print-area { position: absolute; left: 0; top: 0; }
          .no-print { display: none !important; }

          @page {
            size: 100mm 148mm;
            margin: 0;
          }

          .postcard-page {
            width: 100mm;
            height: 148mm;
            page-break-after: always;
            margin: 0;
            padding: 8mm;
            box-sizing: border-box;
          }
          .postcard-page:last-child {
            page-break-after: auto;
          }
        }

        /* 画面プレビュー用スタイル */
        @media screen {
          .postcard-page {
            width: 100mm;
            height: 148mm;
            border: 1px solid #ccc;
            margin: 16px auto;
            padding: 8mm;
            box-sizing: border-box;
            background: white;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
        }
      `}</style>

      <div className="postcard-print-area">
        {postcards.map((card, i) => {
          const kanjiNenka = toKanjiNenkaLabel(card.nenkaLabel);
          return (
            <div key={i}>
              {/* ===== 宛名面（表面）===== */}
              <div className="postcard-page" style={{
                fontFamily: 'serif',
                writingMode: 'vertical-rl' as const,
                position: 'relative',
                padding: 0,
              }}>
                {/* 郵便番号（右上・横書き・日本郵便ハガキ規格準拠） */}
                {card.parishionerPostalCode && (() => {
                  const digits = card.parishionerPostalCode.replace(/[^0-9]/g, '');
                  if (digits.length !== 7) return null;
                  return (
                    <div style={{
                      position: 'absolute',
                      top: '8.5mm',
                      left: '40mm',
                      writingMode: 'horizontal-tb' as const,
                      display: 'flex',
                      gap: 0,
                    }}>
                      {/* 上3桁 */}
                      {digits.slice(0, 3).split('').map((d, j) => (
                        <span key={j} style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '6.5mm',
                          height: '8mm',
                          fontSize: '14pt',
                          fontFamily: 'sans-serif',
                        }}>{d}</span>
                      ))}
                      {/* 3桁と4桁の間のスペース（ハイフン位置） */}
                      <span style={{ width: '3.5mm' }} />
                      {/* 下4桁 */}
                      {digits.slice(3, 7).split('').map((d, j) => (
                        <span key={j + 3} style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '6.5mm',
                          height: '8mm',
                          fontSize: '14pt',
                          fontFamily: 'sans-serif',
                        }}>{d}</span>
                      ))}
                    </div>
                  );
                })()}

                {/* 宛先住所（右側・縦書き） */}
                <div style={{
                  position: 'absolute',
                  top: '28mm',
                  right: '10mm',
                  bottom: '15mm',
                  fontSize: '14pt',
                  lineHeight: 1.8,
                }}>
                  {wrapNumbers(card.parishionerAddress)}
                </div>

                {/* 宛名（左右中央・縦書き） */}
                <div style={{
                  position: 'absolute',
                  top: '34mm',
                  right: '0',
                  left: '0',
                  bottom: '15mm',
                  display: 'flex',
                  alignItems: 'center',
                }}>
                  <p style={{
                    margin: 0,
                    fontSize: '24pt',
                    fontWeight: 'bold',
                    letterSpacing: '0.7em',
                  }}>
                    {card.parishionerName}
                    <span style={{ fontSize: '16pt', fontWeight: 'normal', marginTop: '5mm', display: 'inline-block' }}>様</span>
                  </p>
                </div>

{/* 差出人（寺院名・住所）は不要のため省略 */}
              </div>

              {/* ===== 通信面（裏面・法要案内・全体縦書き）===== */}
              <div className="postcard-page" style={{
                fontFamily: 'serif',
                writingMode: 'vertical-rl' as const,
                fontSize: '10pt',
                lineHeight: 2,
                overflow: 'hidden',
              }}>
                <p style={{ fontSize: '14pt', fontWeight: 'bold', margin: '0 0 3mm', textAlign: 'center' }}>
                  年忌法要のご案内
                </p>

                <p style={{ margin: '0 0 2mm' }}>
                  拝啓　時下ますますご清祥のこととお慶び申し上げます
                </p>
                <p style={{ margin: '0 0 3mm' }}>
                  さて　左記の通り{kanjiNenka}法要を勤修いたしますので　ご参詣くださいますようご案内申し上げます
                </p>

                <p style={{ textAlign: 'center', margin: '3mm 0 2mm' }}>記</p>

                <div style={{ margin: '0 0 2mm' }}>
                  <p style={{ margin: '0 0 1mm' }}>法名　{card.deceasedBuddhistName}</p>
                  <p style={{ margin: '0 0 1mm' }}>法要　{kanjiNenka}</p>
                  <p style={{ margin: '0 0 1mm' }}>日時　{formatDateTimeKanji(card.scheduledDate, card.scheduledTime)}</p>
                </div>

                <p style={{ marginTop: 'auto', fontSize: '9pt' }}>{card.templeName}　電話<span style={{ textOrientation: 'upright' as const }}>{card.templePhone}</span></p>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
