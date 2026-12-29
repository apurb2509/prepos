<?php

declare(strict_types=1);

use PrepOS\Helpers\Security;

return static function (PDO $db): void {
    $systemTopics = [
        'Arrays', 'Strings', 'Hashing', 'Sorting', 'Binary Search',
        'Two Pointers', 'Sliding Window', 'Linked Lists', 'Stacks', 'Queues',
        'Trees', 'BST', 'Heaps', 'Recursion', 'Backtracking',
        'Greedy', 'Dynamic Programming', 'Graphs', 'Tries', 'Bit Manipulation',
        'Advanced Algorithms',
    ];

    $topicStmt = $db->prepare(
        'INSERT IGNORE INTO question_topics (user_id, name, slug, is_system)
         VALUES (NULL, :name, :slug, 1)'
    );
    foreach ($systemTopics as $name) {
        $slug = strtolower(str_replace(' ', '-', $name));
        $topicStmt->execute(['name' => $name, 'slug' => $slug]);
    }

    // Optional demo account (clearly marked demo, separate from user-created accounts)
    $existing = $db->prepare('SELECT id FROM users WHERE username = :username LIMIT 1');
    $existing->execute(['username' => 'demo_prepos']);
    if ($existing->fetch()) {
        return;
    }

    $db->beginTransaction();
    try {
        $userStmt = $db->prepare(
            'INSERT INTO users (full_name, username, email, password_hash, email_verified_at, status)
             VALUES (:name, :username, :email, :hash, NOW(), "active")'
        );
        $userStmt->execute([
            'name' => 'Demo Candidate',
            'username' => 'demo_prepos',
            'email' => 'demo@prepos.local',
            'hash' => Security::hashPassword('PrepOS@Demo2026'),
        ]);
        $userId = (int) $db->lastInsertId();

        $db->prepare('INSERT INTO user_profiles (user_id, target_role, target_companies) VALUES (:uid, :role, :companies)')
            ->execute(['uid' => $userId, 'role' => 'Software Development Engineer', 'companies' => 'Product Engineering Teams']);
        $db->prepare('INSERT INTO user_settings (user_id) VALUES (:uid)')->execute(['uid' => $userId]);

        $arraysId = (int) $db->query('SELECT id FROM question_topics WHERE slug = "arrays" LIMIT 1')->fetchColumn();
        $dpId = (int) $db->query('SELECT id FROM question_topics WHERE slug = "dynamic-programming" LIMIT 1')->fetchColumn();
        $graphsId = (int) $db->query('SELECT id FROM question_topics WHERE slug = "graphs" LIMIT 1')->fetchColumn();

        $qStmt = $db->prepare(
            'INSERT INTO questions (user_id, question_code, title, problem_statement, difficulty, topic_id, source_platform, status, sample_cases, hidden_cases, is_demo)
             VALUES (:uid, :code, :title, :stmt, :diff, :tid, :src, :status, :samples, :hidden, 1)'
        );
        $demoQuestions = [
            ['PRE-001', 'Two Sum', 'Find indices of the two numbers that add up to target.', 'easy', $arraysId, 'LeetCode', 'solved'],
            ['PRE-002', 'House Robber', 'Maximize non-adjacent sum in an integer array.', 'moderate', $dpId, 'LeetCode', 'solved'],
            ['PRE-003', 'Word Ladder', 'Find shortest transformation sequence length from beginWord to endWord.', 'hard', $graphsId, 'LeetCode', 'attempted'],
        ];
        foreach ($demoQuestions as [$code, $title, $stmtText, $diff, $tid, $src, $status]) {
            $qStmt->execute([
                'uid' => $userId,
                'code' => $code,
                'title' => $title,
                'stmt' => $stmtText,
                'diff' => $diff,
                'tid' => $tid ?: null,
                'src' => $src,
                'status' => $status,
                'samples' => json_encode([['input' => '4\n2 7 11 15\n9', 'output' => '0 1']]),
                'hidden' => json_encode([['input' => '3\n3 2 4\n6', 'output' => '1 2']]),
            ]);
        }

        $db->commit();
    } catch (\Throwable $e) {
        $db->rollBack();
        throw $e;
    }
};

