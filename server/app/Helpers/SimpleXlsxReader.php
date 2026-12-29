<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

use RuntimeException;
use SimpleXMLElement;

/**
 * Pure-PHP .xlsx workbook reader using zlib (no ZipArchive extension required).
 * Reads sheet names, cell values, shared strings, and sheet hyperlink relationships.
 */
final class SimpleXlsxReader
{
    /**
     * @return array{
     *   sheets: array<int, array{
     *     name: string,
     *     rows: array<int, array<string, array{value: string, link: ?string}>>
     *   }>
     * }
     */
    public static function parseFile(string $filePath, ?callable $sheetNameFilter = null): array
    {
        if (!is_file($filePath)) {
            throw new RuntimeException("XLSX file not found: {$filePath}");
        }

        $binary = file_get_contents($filePath);
        if ($binary === false || strlen($binary) < 22) {
            throw new RuntimeException("Unable to read XLSX archive: {$filePath}");
        }

        $entries = self::extractZipEntries($binary);
        $sharedStrings = isset($entries['xl/sharedStrings.xml'])
            ? self::parseSharedStrings($entries['xl/sharedStrings.xml'])
            : [];

        if (!isset($entries['xl/workbook.xml'], $entries['xl/_rels/workbook.xml.rels'])) {
            throw new RuntimeException('Invalid XLSX structure: missing workbook XML.');
        }

        $wbRels = self::parseRelationships($entries['xl/_rels/workbook.xml.rels'], 'xl/');
        $wbXml = self::loadXml($entries['xl/workbook.xml']);

        $sheets = [];
        if (isset($wbXml->sheets->sheet)) {
            foreach ($wbXml->sheets->sheet as $sheetNode) {
                $attrs = $sheetNode->attributes();
                $nsAttrs = $sheetNode->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships');
                $name = (string) ($attrs['name'] ?? 'Sheet');
                if ($sheetNameFilter !== null && !$sheetNameFilter($name)) {
                    continue;
                }
                $relId = (string) ($nsAttrs['id'] ?? '');
                if ($relId === '' || !isset($wbRels[$relId])) {
                    continue;
                }

                $sheetPath = $wbRels[$relId];
                if (!isset($entries[$sheetPath])) {
                    continue;
                }

                $sheetDir = dirname($sheetPath);
                $sheetBase = basename($sheetPath);
                $relsPath = ($sheetDir === '.' ? '' : $sheetDir . '/') . '_rels/' . $sheetBase . '.rels';
                $hyperlinks = [];
                if (isset($entries[$relsPath])) {
                    $sheetRels = self::parseRelationships($entries[$relsPath], '');
                    $hyperlinks = $sheetRels;
                }

                $rows = self::parseSheet($entries[$sheetPath], $sharedStrings, $hyperlinks);
                $sheets[] = [
                    'name' => $name,
                    'rows' => $rows,
                ];
            }
        }

        return ['sheets' => $sheets];
    }

    /**
     * Parses ZIP central directory records and inflates DEFLATE entries.
     *
     * @return array<string, string>
     */
    private static function extractZipEntries(string $binary): array
    {
        $len = strlen($binary);
        $searchStart = max(0, $len - 65557);
        $pos = strrpos($binary, "\x50\x4b\x05\x06");
        $eocdOffset = ($pos !== false && $pos >= $searchStart) ? $pos : -1;

        if ($eocdOffset < 0) {
            throw new RuntimeException('Invalid XLSX: ZIP End-of-Central-Directory not found.');
        }

        $eocd = unpack('vtotalEntries/VcdSize/VcdOffset', substr($binary, $eocdOffset + 10, 10));
        if ($eocd === false) {
            throw new RuntimeException('Failed reading ZIP EOCD header.');
        }

        $offset = (int) $eocd['cdOffset'];
        $total = (int) $eocd['totalEntries'];
        $files = [];

        for ($idx = 0; $idx < $total && $offset + 46 <= $len; $idx++) {
            if (substr($binary, $offset, 4) !== "\x50\x4b\x01\x02") {
                break;
            }

            $header = unpack(
                'vmethod/x4/Vcrc/VcompSize/VuncompSize/vnameLen/vextraLen/vcommentLen/x8/VlocalOffset',
                substr($binary, $offset + 10, 36)
            );
            if ($header === false) {
                break;
            }

            $nameLen = (int) $header['nameLen'];
            $extraLen = (int) $header['extraLen'];
            $commentLen = (int) $header['commentLen'];
            $entryName = substr($binary, $offset + 46, $nameLen);
            $offset += 46 + $nameLen + $extraLen + $commentLen;

            // Only XML and .rels metadata are needed from the workbook archive
            if (!str_ends_with($entryName, '.xml') && !str_ends_with($entryName, '.rels')) {
                continue;
            }

            $localOffset = (int) $header['localOffset'];
            if ($localOffset + 30 > $len || substr($binary, $localOffset, 4) !== "\x50\x4b\x03\x04") {
                continue;
            }

            $local = unpack('vnameLen/vextraLen', substr($binary, $localOffset + 26, 4));
            if ($local === false) {
                continue;
            }

            $dataStart = $localOffset + 30 + (int) $local['nameLen'] + (int) $local['extraLen'];
            $compSize = (int) $header['compSize'];
            if ($dataStart + $compSize > $len) {
                continue;
            }

            $raw = substr($binary, $dataStart, $compSize);
            $method = (int) $header['method'];

            if ($method === 0) {
                $files[$entryName] = $raw;
            } elseif ($method === 8) {
                $inflated = @gzinflate($raw);
                if ($inflated !== false) {
                    $files[$entryName] = $inflated;
                }
            }
        }

        return $files;
    }

    /**
     * @return array<int, string>
     */
    private static function parseSharedStrings(string $xmlString): array
    {
        $xml = self::loadXml($xmlString);
        $list = [];
        foreach ($xml->si as $si) {
            if (isset($si->t)) {
                $list[] = (string) $si->t;
            } elseif (isset($si->r)) {
                $text = '';
                foreach ($si->r as $run) {
                    $text .= (string) ($run->t ?? '');
                }
                $list[] = $text;
            } else {
                $list[] = '';
            }
        }
        return $list;
    }

    /**
     * @return array<string, string>
     */
    private static function parseRelationships(string $xmlString, string $prefix): array
    {
        $xml = self::loadXml($xmlString);
        $rels = [];
        foreach ($xml->Relationship as $rel) {
            $attrs = $rel->attributes();
            $id = (string) ($attrs['Id'] ?? '');
            $target = (string) ($attrs['Target'] ?? '');
            if ($id === '' || $target === '') {
                continue;
            }
            if ($prefix !== '' && !str_starts_with($target, 'http') && !str_starts_with($target, '/')) {
                $target = $prefix . ltrim($target, '/');
            } elseif (str_starts_with($target, '/')) {
                $target = ltrim($target, '/');
            }
            $rels[$id] = $target;
        }
        return $rels;
    }

    /**
     * @param array<int, string> $sharedStrings
     * @param array<string, string> $relLinks
     * @return array<int, array<string, array{value: string, link: ?string}>>
     */
    private static function parseSheet(string $xmlString, array $sharedStrings, array $relLinks): array
    {
        $xml = self::loadXml($xmlString);

        $cellLinks = [];
        if (isset($xml->hyperlinks->hyperlink)) {
            foreach ($xml->hyperlinks->hyperlink as $hl) {
                $attrs = $hl->attributes();
                $nsAttrs = $hl->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships');
                $ref = (string) ($attrs['ref'] ?? '');
                $rId = (string) ($nsAttrs['id'] ?? '');
                $target = $rId !== '' && isset($relLinks[$rId]) ? $relLinks[$rId] : (string) ($attrs['location'] ?? '');
                if ($ref !== '' && $target !== '') {
                    foreach (self::expandCellRefRange($ref) as $coord) {
                        $cellLinks[$coord] = $target;
                    }
                }
            }
        }

        $rows = [];
        if (isset($xml->sheetData->row)) {
            foreach ($xml->sheetData->row as $rowNode) {
                $rowAttrs = $rowNode->attributes();
                $rowIndex = (int) ($rowAttrs['r'] ?? 0);
                if ($rowIndex <= 0) {
                    continue;
                }
                $rowMap = [];
                foreach ($rowNode->c as $cell) {
                    $cAttrs = $cell->attributes();
                    $ref = (string) ($cAttrs['r'] ?? '');
                    $col = preg_replace('/\d+/', '', $ref) ?: '';
                    if ($col === '') {
                        continue;
                    }

                    $type = (string) ($cAttrs['t'] ?? '');
                    $value = '';
                    if ($type === 's') {
                        $idx = (int) ($cell->v ?? -1);
                        $value = $sharedStrings[$idx] ?? '';
                    } elseif ($type === 'inlineStr') {
                        if (isset($cell->is->t)) {
                            $value = (string) $cell->is->t;
                        } elseif (isset($cell->is->r)) {
                            foreach ($cell->is->r as $r) {
                                $value .= (string) ($r->t ?? '');
                            }
                        }
                    } elseif (isset($cell->v)) {
                        $value = (string) $cell->v;
                    }

                    $trimmed = trim($value);
                    $link = $cellLinks[$ref] ?? null;
                    if ($trimmed !== '' || $link !== null) {
                        $rowMap[$col] = [
                            'value' => $trimmed,
                            'link' => $link,
                        ];
                    }
                }

                if ($rowMap !== []) {
                    $rows[$rowIndex] = $rowMap;
                }
            }
        }

        return $rows;
    }

    /**
     * Expands e.g. "C6:C7" or "C4" into individual coordinates.
     *
     * @return array<int, string>
     */
    private static function expandCellRefRange(string $range): array
    {
        if (!str_contains($range, ':')) {
            return [$range];
        }

        [$start, $end] = explode(':', $range, 2);
        if (
            !preg_match('/^([A-Z]+)(\d+)$/', $start, $m1) ||
            !preg_match('/^([A-Z]+)(\d+)$/', $end, $m2)
        ) {
            return [$start];
        }

        $col1 = self::colToNum($m1[1]);
        $col2 = self::colToNum($m2[1]);
        $row1 = (int) $m1[2];
        $row2 = (int) $m2[2];

        if (($row2 - $row1) * ($col2 - $col1) > 100) {
            return [$start];
        }

        $coords = [];
        for ($c = min($col1, $col2); $c <= max($col1, $col2); $c++) {
            $colStr = self::numToCol($c);
            for ($r = min($row1, $row2); $r <= max($row1, $row2); $r++) {
                $coords[] = $colStr . $r;
            }
        }
        return $coords;
    }

    private static function colToNum(string $col): int
    {
        $n = 0;
        for ($i = 0, $len = strlen($col); $i < $len; $i++) {
            $n = ($n * 26) + (ord($col[$i]) - 64);
        }
        return $n;
    }

    private static function numToCol(int $num): string
    {
        $col = '';
        while ($num > 0) {
            $rem = ($num - 1) % 26;
            $col = chr(65 + $rem) . $col;
            $num = intdiv($num - 1, 26);
        }
        return $col;
    }

    private static function loadXml(string $xmlString): SimpleXMLElement
    {
        $prev = libxml_use_internal_errors(true);
        $xml = simplexml_load_string($xmlString);
        libxml_clear_errors();
        libxml_use_internal_errors($prev);

        if (!$xml instanceof SimpleXMLElement) {
            throw new RuntimeException('Malformed XML inside XLSX workbook.');
        }

        return $xml;
    }
}
