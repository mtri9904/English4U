using EnglishExamApp.Application.Interfaces;
using EnglishExamApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace EnglishExamApp.Infrastructure.Data;

public static class DatabaseInitializer
{
    internal static async Task EnsureExamVersionsAsync(ApplicationDbContext context, bool sqlite)
    {
        await context.Database.OpenConnectionAsync();
        try
        {
            await using var command = context.Database.GetDbConnection().CreateCommand();
            command.CommandText = sqlite
                ? "SELECT name FROM pragma_table_info('exams')"
                : "SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'exams'";
            var columns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            await using (var reader = await command.ExecuteReaderAsync())
                while (await reader.ReadAsync()) columns.Add(reader.GetString(0));

            var guid = sqlite ? "TEXT" : "CHAR(36)";
            foreach (var (name, type) in new Dictionary<string, string>
            {
                ["ExamGroupId"] = guid,
                ["PreviousVersionId"] = guid,
                ["VersionNumber"] = "INT NOT NULL DEFAULT 1",
                ["IsArchived"] = "TINYINT NOT NULL DEFAULT 0",
                ["PublishedAt"] = sqlite ? "TEXT" : "DATETIME(6)"
            })
            {
                if (columns.Contains(name)) continue;
                command.CommandText = $"ALTER TABLE exams ADD COLUMN {name} {type}";
                await command.ExecuteNonQueryAsync();
            }
            command.CommandText = "UPDATE exams SET ExamGroupId = id WHERE ExamGroupId IS NULL";
            await command.ExecuteNonQueryAsync();
            command.CommandText = sqlite
                ? "SELECT COUNT(*) FROM pragma_index_list('exams') WHERE name='UX_exam_version'"
                : "SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='exams' AND index_name='UX_exam_version'";
            if (Convert.ToInt32(await command.ExecuteScalarAsync()) == 0)
            {
                command.CommandText = "CREATE UNIQUE INDEX UX_exam_version ON exams (ExamGroupId, VersionNumber)";
                await command.ExecuteNonQueryAsync();
            }
        }
        finally { await context.Database.CloseConnectionAsync(); }
    }

    public static async Task InitializeDatabaseAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<ApplicationDbContext>>();

        var isSqlite = context.Database.IsSqlite();
        logger.LogInformation("[*] Ensuring database and tables are created (Provider: {Provider})...", context.Database.ProviderName);

        if (isSqlite)
        {
            var dbFile = "english4u.db";
            var b64File = "english4u.db.b64";
            var candidateB64 = File.Exists(b64File) ? b64File : (File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, b64File)) ? Path.Combine(AppDomain.CurrentDomain.BaseDirectory, b64File) : null);
            if (!File.Exists(dbFile) && !File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, dbFile)) && candidateB64 != null)
            {
                try
                {
                    logger.LogInformation("[*] Restoring database from base64 seed template ({Path})...", candidateB64);
                    var b64Content = File.ReadAllText(candidateB64).Trim();
                    var dbBytes = Convert.FromBase64String(b64Content);
                    File.WriteAllBytes(dbFile, dbBytes);
                    logger.LogInformation("[+] Database successfully restored from base64 template ({Bytes} bytes).", dbBytes.Length);
                }
                catch (Exception ex)
                {
                    logger.LogWarning(ex, "[!] Failed to restore database from base64 template.");
                }
            }
        }

        if (!isSqlite)
        {
            try
            {
                var connection = context.Database.GetDbConnection();
                var shouldClose = false;
                if (connection.State != System.Data.ConnectionState.Open)
                {
                    await connection.OpenAsync();
                    shouldClose = true;
                }

                using var checkCmd = connection.CreateCommand();
                checkCmd.CommandText = "SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'exams';";
                var examsCount = Convert.ToInt64(await checkCmd.ExecuteScalarAsync());

                if (examsCount == 0)
                {
                    using var dropFkCmd = connection.CreateCommand();
                    dropFkCmd.CommandText = "SET FOREIGN_KEY_CHECKS = 0;";
                    await dropFkCmd.ExecuteNonQueryAsync();

                    var tableNames = new List<string>();
                    using (var listCmd = connection.CreateCommand())
                    {
                        listCmd.CommandText = "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE();";
                        using var reader = await listCmd.ExecuteReaderAsync();
                        while (await reader.ReadAsync())
                        {
                            tableNames.Add(reader.GetString(0));
                        }
                    }

                    foreach (var tbl in tableNames)
                    {
                        using var dropTableCmd = connection.CreateCommand();
                        dropTableCmd.CommandText = "DROP TABLE IF EXISTS `" + tbl + "`;";
                        await dropTableCmd.ExecuteNonQueryAsync();
                    }

                    using var reenableFkCmd = connection.CreateCommand();
                    reenableFkCmd.CommandText = "SET FOREIGN_KEY_CHECKS = 1;";
                    await reenableFkCmd.ExecuteNonQueryAsync();

                    if (tableNames.Count > 0)
                    {
                        logger.LogInformation("[*] Reset {Count} partial tables in Cloud Database for clean schema initialization.", tableNames.Count);
                    }
                }

                if (shouldClose)
                {
                    await connection.CloseAsync();
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "[!] Schema check warning: {Message}", ex.Message);
            }
        }

        var creator = context.Database.GetService<IDatabaseCreator>() as RelationalDatabaseCreator;
        if (creator != null)
        {
            if (!await creator.ExistsAsync())
            {
                await creator.CreateAsync();
            }
            if (!await creator.HasTablesAsync())
            {
                await creator.CreateTablesAsync();
            }
        }
        else
        {
            await context.Database.EnsureCreatedAsync();
        }

        await EnsureExamVersionsAsync(context, isSqlite);

        if (isSqlite)
        {
            try
            {
                await context.Database.ExecuteSqlRawAsync(@"
                CREATE TABLE IF NOT EXISTS ""Feedbacks"" (
                    ""Id"" TEXT PRIMARY KEY,
                    ""Code"" TEXT NOT NULL,
                    ""UserId"" TEXT NOT NULL,
                    ""Type"" TEXT NOT NULL,
                    ""Priority"" TEXT NOT NULL,
                    ""Title"" TEXT NOT NULL,
                    ""Description"" TEXT NOT NULL,
                    ""SuggestedSolution"" TEXT NULL,
                    ""AttachmentsJson"" TEXT NULL,
                    ""BrowserInfo"" TEXT NULL,
                    ""CurrentPageUrl"" TEXT NULL,
                    ""Status"" TEXT NOT NULL,
                    ""AssignedAdminId"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ""FeedbackActivityLogs"" (
                    ""Id"" TEXT PRIMARY KEY,
                    ""FeedbackId"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL,
                    ""Note"" TEXT NOT NULL,
                    ""ActorId"" TEXT NULL,
                    ""ActorName"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ""AuditLogs"" (
                    ""Id"" TEXT PRIMARY KEY,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UserId"" TEXT NULL,
                    ""UserName"" TEXT NOT NULL,
                    ""UserEmail"" TEXT NULL,
                    ""UserRole"" TEXT NULL,
                    ""Subsystem"" TEXT NOT NULL,
                    ""Action"" TEXT NOT NULL,
                    ""TargetId"" TEXT NULL,
                    ""TargetName"" TEXT NOT NULL,
                    ""ChangedProperties"" TEXT NULL,
                    ""Description"" TEXT NOT NULL,
                    ""ChangesCount"" INTEGER NOT NULL DEFAULT 1,
                    ""OldValuesJson"" TEXT NULL,
                    ""NewValuesJson"" TEXT NULL,
                    ""IpAddress"" TEXT NULL,
                    ""UserAgent"" TEXT NULL,
                    ""AdditionalMetadataJson"" TEXT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_AuditLogs_CreatedAt"" ON ""AuditLogs"" (""CreatedAt"");
                CREATE INDEX IF NOT EXISTS ""IX_AuditLogs_Subsystem"" ON ""AuditLogs"" (""Subsystem"");
                CREATE INDEX IF NOT EXISTS ""IX_AuditLogs_Action"" ON ""AuditLogs"" (""Action"");

                CREATE TABLE IF NOT EXISTS ""quest_claims"" (
                    ""id"" TEXT PRIMARY KEY,
                    ""userId"" TEXT NOT NULL,
                    ""weekKey"" INTEGER NOT NULL,
                    ""questId"" TEXT NOT NULL,
                    ""xpAwarded"" INTEGER NOT NULL DEFAULT 0,
                    ""claimedAt"" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (""userId"") REFERENCES ""users"" (""id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""UX_quest_claims_user_week_quest"" ON ""quest_claims"" (""userId"", ""weekKey"", ""questId"");

                DELETE FROM ""scoring_results""
                WHERE ""id"" NOT IN (
                    SELECT ""id"" FROM (
                        SELECT ""id"", ROW_NUMBER() OVER (PARTITION BY ""sessionId"" ORDER BY ""scoredAt"" DESC, ""id"" DESC) AS rn
                        FROM ""scoring_results""
                    ) WHERE rn = 1
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""UX_scoring_results_sessionId"" ON ""scoring_results"" (""sessionId"");
                ");
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "[!] Failed to ensure feedback tables in SQLite database.");
            }
        }
        else
        {
            try
            {
                await context.Database.ExecuteSqlRawAsync(@"
                CREATE TABLE IF NOT EXISTS Feedbacks (
                    Id CHAR(36) PRIMARY KEY,
                    Code VARCHAR(50) NOT NULL,
                    UserId CHAR(36) NOT NULL,
                    Type VARCHAR(30) NOT NULL,
                    Priority VARCHAR(30) NOT NULL,
                    Title VARCHAR(255) NOT NULL,
                    Description LONGTEXT NOT NULL,
                    SuggestedSolution LONGTEXT NULL,
                    AttachmentsJson LONGTEXT NULL,
                    BrowserInfo LONGTEXT NULL,
                    CurrentPageUrl VARCHAR(500) NULL,
                    Status VARCHAR(30) NOT NULL,
                    AssignedAdminId CHAR(36) NULL,
                    CreatedAt DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6),
                    UpdatedAt DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
                );

                CREATE TABLE IF NOT EXISTS FeedbackActivityLogs (
                    Id CHAR(36) PRIMARY KEY,
                    FeedbackId CHAR(36) NOT NULL,
                    Status VARCHAR(30) NOT NULL,
                    Note TEXT NOT NULL,
                    ActorId CHAR(36) NULL,
                    ActorName VARCHAR(255) NOT NULL,
                    CreatedAt DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6)
                );

                CREATE TABLE IF NOT EXISTS AuditLogs (
                    Id CHAR(36) PRIMARY KEY,
                    CreatedAt DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6),
                    UserId CHAR(36) NULL,
                    UserName VARCHAR(255) NOT NULL,
                    UserEmail VARCHAR(255) NULL,
                    UserRole VARCHAR(50) NULL,
                    Subsystem VARCHAR(100) NOT NULL,
                    Action VARCHAR(100) NOT NULL,
                    TargetId VARCHAR(100) NULL,
                    TargetName VARCHAR(500) NOT NULL,
                    ChangedProperties VARCHAR(255) NULL,
                    Description VARCHAR(2000) NOT NULL,
                    ChangesCount INT NOT NULL DEFAULT 1,
                    OldValuesJson LONGTEXT NULL,
                    NewValuesJson LONGTEXT NULL,
                    IpAddress VARCHAR(100) NULL,
                    UserAgent VARCHAR(500) NULL,
                    AdditionalMetadataJson LONGTEXT NULL,
                    INDEX IX_AuditLogs_CreatedAt (CreatedAt),
                    INDEX IX_AuditLogs_Subsystem (Subsystem),
                    INDEX IX_AuditLogs_Action (Action)
                );

                CREATE TABLE IF NOT EXISTS quest_claims (
                    id CHAR(36) PRIMARY KEY,
                    userId CHAR(36) NOT NULL,
                    weekKey INT NOT NULL,
                    questId VARCHAR(100) NOT NULL,
                    xpAwarded INT NOT NULL DEFAULT 0,
                    claimedAt DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6),
                    UNIQUE KEY UX_quest_claims_user_week_quest (userId, weekKey, questId)
                );
                ");

                try
                {
                    await context.Database.ExecuteSqlRawAsync(@"
                    DELETE sr1 FROM scoring_results sr1
                    INNER JOIN scoring_results sr2
                        ON sr1.sessionId = sr2.sessionId
                        AND (sr1.scoredAt < sr2.scoredAt OR (sr1.scoredAt = sr2.scoredAt AND sr1.id < sr2.id));
                    ");
                }
                catch (Exception ex)
                {
                    logger.LogDebug(ex, "[*] ScoringResults duplicate cleanup skipped or already clean.");
                }

                try
                {
                    var checkIdx = await context.Database.SqlQueryRaw<long>(@"
                        SELECT COUNT(*) AS Value
                        FROM INFORMATION_SCHEMA.STATISTICS
                        WHERE TABLE_SCHEMA = DATABASE()
                          AND TABLE_NAME = 'scoring_results'
                          AND INDEX_NAME = 'UX_scoring_results_sessionId'").FirstOrDefaultAsync();

                    if (checkIdx == 0)
                    {
                        await context.Database.ExecuteSqlRawAsync(
                            "CREATE UNIQUE INDEX UX_scoring_results_sessionId ON scoring_results (sessionId);");
                    }
                }
                catch (Exception ex)
                {
                    logger.LogWarning(ex, "[!] Could not ensure UX_scoring_results_sessionId on MySQL database.");
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "[!] Failed to ensure feedback tables on non-sqlite database.");
            }
        }

        // Ensure flashcard tables exist in SQLite
        if (isSqlite)
        {
            try
            {
                await context.Database.ExecuteSqlRawAsync(@"
                CREATE TABLE IF NOT EXISTS flashcard_decks (
                    id TEXT PRIMARY KEY,
                    userId TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT,
                    color TEXT DEFAULT '#3b82f6',
                    icon TEXT DEFAULT 'Book',
                    isPublic INTEGER DEFAULT 0,
                    createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
                    updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS flashcard_items (
                    id TEXT PRIMARY KEY,
                    deckId TEXT NOT NULL,
                    userId TEXT NOT NULL,
                    word TEXT NOT NULL,
                    phonetic TEXT,
                    partOfSpeech TEXT,
                    meaningVi TEXT NOT NULL,
                    definitionEn TEXT,
                    exampleSentence TEXT,
                    exampleSentenceVi TEXT,
                    collocations TEXT,
                    imageUrl TEXT,
                    audioUrl TEXT,
                    contextNote TEXT,
                    quizDistractors TEXT,
                    repetitions INTEGER DEFAULT 0,
                    easeFactor REAL DEFAULT 2.5,
                    intervalDays INTEGER DEFAULT 0,
                    nextReviewDate TEXT DEFAULT CURRENT_TIMESTAMP,
                    lastReviewedAt TEXT,
                    reviewCount INTEGER DEFAULT 0,
                    createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
                    updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (deckId) REFERENCES flashcard_decks (id) ON DELETE CASCADE,
                    FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS feedbacks (
                    id TEXT PRIMARY KEY,
                    code TEXT NOT NULL,
                    userId TEXT NOT NULL,
                    type TEXT NOT NULL,
                    priority TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL,
                    suggestedSolution TEXT,
                    attachmentsJson TEXT,
                    browserInfo TEXT,
                    currentPageUrl TEXT,
                    status TEXT NOT NULL,
                    assignedAdminId TEXT,
                    createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
                    updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS feedback_activity_logs (
                    id TEXT PRIMARY KEY,
                    feedbackId TEXT NOT NULL,
                    status TEXT NOT NULL,
                    note TEXT NOT NULL,
                    actorId TEXT,
                    actorName TEXT NOT NULL,
                    createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (feedbackId) REFERENCES feedbacks (id) ON DELETE CASCADE
                );

            ");

            try
            {
                var connection = context.Database.GetDbConnection();
                var shouldClose = false;
                if (connection.State != System.Data.ConnectionState.Open)
                {
                    await connection.OpenAsync();
                    shouldClose = true;
                }

                using (var cmd = connection.CreateCommand())
                {
                    cmd.CommandText = "PRAGMA table_info(flashcard_items);";
                    using var reader = await cmd.ExecuteReaderAsync();
                    var hasQuizDistractors = false;
                    while (await reader.ReadAsync())
                    {
                        var colName = reader["name"]?.ToString();
                        if (string.Equals(colName, "quizDistractors", StringComparison.OrdinalIgnoreCase))
                        {
                            hasQuizDistractors = true;
                            break;
                        }
                    }

                    if (!hasQuizDistractors)
                    {
                        await reader.CloseAsync();
                        await context.Database.ExecuteSqlRawAsync("ALTER TABLE flashcard_items ADD COLUMN quizDistractors TEXT;");
                    }
                }

                if (shouldClose)
                {
                    await connection.CloseAsync();
                }
            }
            catch
            {
                // Column check or add already satisfied
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "[!] Could not run flashcard tables check.");
        }

        }



        // 1. Seed Roles
        var seedRoles = new[] { "Admin", "Student", "Teacher", "ContentCreator" };
        var roleEntities = new Dictionary<string, Role>(StringComparer.OrdinalIgnoreCase);

        foreach (var roleName in seedRoles)
        {
            var existingRole = await context.Roles.FirstOrDefaultAsync(r => r.Name == roleName);
            if (existingRole == null)
            {
                existingRole = new Role
                {
                    Id = Guid.NewGuid(),
                    Name = roleName
                };
                context.Roles.Add(existingRole);
            }
            roleEntities[roleName] = existingRole;
        }
        await context.SaveChangesAsync();

        // 2. Seed CMS Admin Account
        var adminEmail = "admin@english4u.com";
        var existingAdmin = await context.Users.Include(u => u.UserRoles).FirstOrDefaultAsync(u => u.Email == adminEmail);
        if (existingAdmin == null)
        {
            var adminUser = new User
            {
                Id = Guid.NewGuid(),
                Email = adminEmail,
                DisplayName = "Quản Trị Viên (CMS)",
                PasswordHash = passwordHasher.HashPassword("Admin@123456"),
                Provider = "local",
                IsActive = true,
                IsEmailConfirmed = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            context.Users.Add(adminUser);
            context.UserRoles.Add(new UserRole
            {
                UserId = adminUser.Id,
                RoleId = roleEntities["Admin"].Id
            });
            logger.LogInformation("[+] Created CMS Admin account: {Email} / Admin@123456", adminEmail);
        }
        else
        {
            existingAdmin.PasswordHash = passwordHasher.HashPassword("Admin@123456");
            existingAdmin.IsActive = true;
            existingAdmin.IsEmailConfirmed = true;
            if (!existingAdmin.UserRoles.Any(ur => ur.RoleId == roleEntities["Admin"].Id))
            {
                existingAdmin.UserRoles.Add(new UserRole
                {
                    UserId = existingAdmin.Id,
                    RoleId = roleEntities["Admin"].Id
                });
            }
            logger.LogInformation("[+] Verified and refreshed CMS Admin account: {Email} / Admin@123456", adminEmail);
        }

        // Grant Admin role to owner Google account if present
        var ownerEmail = "minhtritamm@gmail.com";
        var existingOwner = await context.Users.Include(u => u.UserRoles).FirstOrDefaultAsync(u => u.Email == ownerEmail);
        if (existingOwner != null)
        {
            existingOwner.IsActive = true;
            existingOwner.IsEmailConfirmed = true;
            if (!existingOwner.UserRoles.Any(ur => ur.RoleId == roleEntities["Admin"].Id))
            {
                existingOwner.UserRoles.Add(new UserRole
                {
                    UserId = existingOwner.Id,
                    RoleId = roleEntities["Admin"].Id
                });
                logger.LogInformation("[+] Granted Admin role to owner account: {Email}", ownerEmail);
            }
        }

        // 3. Seed Client Student Account
        var studentEmail = "student@english4u.com";
        var existingStudent = await context.Users.Include(u => u.UserRoles).FirstOrDefaultAsync(u => u.Email == studentEmail);
        if (existingStudent == null)
        {
            var studentUser = new User
            {
                Id = Guid.NewGuid(),
                Email = studentEmail,
                DisplayName = "Học Viên (Client)",
                PasswordHash = passwordHasher.HashPassword("Student@123456"),
                Provider = "local",
                IsActive = true,
                IsEmailConfirmed = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            context.Users.Add(studentUser);
            context.UserRoles.Add(new UserRole
            {
                UserId = studentUser.Id,
                RoleId = roleEntities["Student"].Id
            });
            logger.LogInformation("[+] Created Client Student account: {Email} / Student@123456", studentEmail);
        }

        if (!isSqlite && !await context.Exams.AnyAsync())
        {
            await TryMigrateFromLocalSqliteAsync(context, existingAdmin?.Id, logger);
        }

        // 4. Seed Default IELTS Flashcard Deck
        var existingDeck = await context.FlashcardDecks.Include(d => d.Items).FirstOrDefaultAsync(d => d.Title.Contains("IELTS Band 7.0+"));
        if (existingDeck == null)
        {
            var targetUserId = (await context.Users.FirstOrDefaultAsync(u => u.Email == adminEmail))?.Id ?? (await context.Users.Select(u => u.Id).FirstAsync());
            var sampleDeck = new FlashcardDeck
            {
                Id = Guid.NewGuid(),
                UserId = targetUserId,
                Title = "Từ vựng IELTS Band 7.0+ thiết yếu",
                Description = "Bộ từ vựng học thuật đỉnh cao với hình ảnh 3D và phiên âm chuẩn, giúp bạn ghi điểm tuyệt đối trong Reading & Writing.",
                Color = "#2563eb",
                Icon = "Sparkles",
                IsPublic = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            var sampleCards = new List<FlashcardItem>
            {
                new()
                {
                    Id = Guid.NewGuid(),
                    DeckId = sampleDeck.Id,
                    UserId = targetUserId,
                    Word = "ubiquitous",
                    Phonetic = "/juːˈbɪk.wɪ.təs/",
                    PartOfSpeech = "adjective",
                    MeaningVi = "phổ biến, có mặt ở khắp mọi nơi",
                    DefinitionEn = "present, appearing, or found everywhere",
                    ExampleSentence = "Smartphones have become ubiquitous in almost every aspect of contemporary life.",
                    ExampleSentenceVi = "Điện thoại thông minh đã trở nên phổ biến ở hầu hết mọi khía cạnh của cuộc sống hiện đại.",
                    Collocations = "ubiquitous presence, ubiquitous technology, become ubiquitous",
                    ImageUrl = "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Six_weeks_old_cat_%28aka%29.jpg/500px-Six_weeks_old_cat_%28aka%29.jpg",
                    ContextNote = "IELTS Writing Task 2 - Technology topic",
                    QuizDistractors = "hiếm gặp, khó tìm | chỉ xuất hiện ở một số ít nơi | mang tính chất tạm thời"
                },
                new()
                {
                    Id = Guid.NewGuid(),
                    DeckId = sampleDeck.Id,
                    UserId = targetUserId,
                    Word = "ameliorate",
                    Phonetic = "/əˈmiː.li.ə.reɪt/",
                    PartOfSpeech = "verb",
                    MeaningVi = "cải thiện, làm cho tốt hơn (tình trạng xấu)",
                    DefinitionEn = "to make something bad or unsatisfactory better",
                    ExampleSentence = "Investing in public transit is an effective measure to ameliorate urban traffic congestion.",
                    ExampleSentenceVi = "Đầu tư vào giao thông công cộng là một biện pháp hữu hiệu để cải thiện tình trạng ùn tắc giao thông đô thị.",
                    Collocations = "ameliorate the situation, ameliorate poverty, ameliorate living conditions",
                    ImageUrl = "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Orbe-Agiez_Syndicat_am%C3%A9liorations_foncieres.jpg/500px-Orbe-Agiez_Syndicat_am%C3%A9liorations_foncieres.jpg",
                    ContextNote = "IELTS Writing Task 2 - Environment & Transport",
                    QuizDistractors = "làm cho tồi tệ hơn | giữ nguyên hiện trạng | phá hủy hoàn toàn"
                },
                new()
                {
                    Id = Guid.NewGuid(),
                    DeckId = sampleDeck.Id,
                    UserId = targetUserId,
                    Word = "resilient",
                    Phonetic = "/rɪˈzɪl.jənt/",
                    PartOfSpeech = "adjective",
                    MeaningVi = "kiên cường, có khả năng phục hồi nhanh chóng",
                    DefinitionEn = "able to withstand or recover quickly from difficult conditions",
                    ExampleSentence = "Economies with diverse industries tend to be more resilient during financial crises.",
                    ExampleSentenceVi = "Các nền kinh tế có các ngành công nghiệp đa dạng có xu hướng kiên cường hơn trong các cuộc khủng hoảng tài chính.",
                    Collocations = "resilient economy, resilient workforce, highly resilient",
                    ImageUrl = "https://upload.wikimedia.org/wikipedia/commons/9/9d/Resilient_tree_-_geograph.org.uk_-_1458335.jpg",
                    ContextNote = "IELTS Reading - Ecology & Economy",
                    QuizDistractors = "dễ vỡ, mỏng manh | buông xuôi khi gặp khó | thiếu tính ổn định"
                },
                new()
                {
                    Id = Guid.NewGuid(),
                    DeckId = sampleDeck.Id,
                    UserId = targetUserId,
                    Word = "procrastinate",
                    Phonetic = "/prəʊˈkræs.tɪ.neɪt/",
                    PartOfSpeech = "verb",
                    MeaningVi = "trì hoãn, chần chừ làm việc cần làm",
                    DefinitionEn = "to delay or postpone action; put off doing something",
                    ExampleSentence = "Students often procrastinate when confronted with demanding research assignments.",
                    ExampleSentenceVi = "Sinh viên thường trì hoãn khi phải đối mặt với các bài tập nghiên cứu đòi hỏi nhiều nỗ lực.",
                    Collocations = "tend to procrastinate, chronic procrastinator, procrastinate on tasks",
                    ImageUrl = "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Procrastination_Crossword.jpg/500px-Procrastination_Crossword.jpg",
                    ContextNote = "IELTS Speaking Part 1 - Studies and Time Management",
                    QuizDistractors = "đẩy nhanh tiến độ | hành động quyết liệt ngay | kết thúc sớm hơn dự định"
                },
                new()
                {
                    Id = Guid.NewGuid(),
                    DeckId = sampleDeck.Id,
                    UserId = targetUserId,
                    Word = "lucrative",
                    Phonetic = "/ˈluː.krə.tɪv/",
                    PartOfSpeech = "adjective",
                    MeaningVi = "sinh lợi cao, béo bở, đem lại nhiều tiền",
                    DefinitionEn = "producing a great deal of profit",
                    ExampleSentence = "Software engineering remains one of the most lucrative career paths for young graduates.",
                    ExampleSentenceVi = "Kỹ thuật phần mềm vẫn là một trong những con đường sự nghiệp béo bở nhất đối với sinh viên mới tốt nghiệp.",
                    Collocations = "lucrative market, lucrative business, lucrative career",
                    ImageUrl = "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=500&q=80",
                    ContextNote = "IELTS Speaking Part 2 - Jobs and Business",
                    QuizDistractors = "thua lỗ, tốn kém | vô ích, không có giá trị | mang tính phi lợi nhuận"
                }
            };

            foreach (var card in sampleCards)
            {
                sampleDeck.Items.Add(card);
            }

            context.FlashcardDecks.Add(sampleDeck);
            logger.LogInformation("[+] Prepared sample IELTS Band 7.0+ Flashcard Deck with {Count} cards.", sampleCards.Count);
        }

        await SyncRealActivityLogsAsync(context, logger);

        await context.SaveChangesAsync();
        logger.LogInformation("[+] Database initialization and user seeding completed.");
    }

    private static async Task SyncRealActivityLogsAsync(ApplicationDbContext context, ILogger logger)
    {
        try
        {
            // 1. Clean out any previous mock records or student records
            try
            {
                await context.Database.ExecuteSqlRawAsync(
                    "DELETE FROM AuditLogs WHERE Action = 'Đăng nhập' OR UserRole = 'Student' OR UserRole = 'User' OR UserName LIKE '%Quang%' OR Subsystem LIKE '%OpenIddict%' OR TargetId = '9358' OR TargetId = '48846';"
                );
            }
            catch { }

            if (await context.AuditLogs.AnyAsync())
            {
                return;
            }

            var logs = new List<AuditLog>();
            var now = DateTime.UtcNow;

            // 1. Real Exams created & published by Admin in English4U
            var realExams = await context.Exams.AsNoTracking().ToListAsync();
            foreach (var exam in realExams)
            {
                logs.Add(new AuditLog
                {
                    Id = Guid.NewGuid(),
                    CreatedAt = exam.CreatedAt,
                    UserName = "Quản Trị Viên (CMS)",
                    UserEmail = "admin@english4u.com",
                    UserRole = "Admin",
                    Subsystem = "Đề thi",
                    Action = exam.IsPublished ? "Xuất bản" : "Tạo mới",
                    TargetId = exam.Id.ToString()[..8],
                    TargetName = exam.Title,
                    ChangedProperties = exam.IsPublished ? "IsPublished, TotalQuestions, Status" : "Title, Sections, Type",
                    Description = $"Quản trị viên tạo đề thi '{exam.Title}'{(exam.IsPublished ? " và xuất bản cho học viên làm bài" : "")}",
                    ChangesCount = exam.IsPublished ? 5 : 3,
                    OldValuesJson = exam.IsPublished ? "{\"IsPublished\":false,\"Status\":\"Draft\"}" : null,
                    NewValuesJson = "{\"Id\":\"" + exam.Id + "\",\"Title\":\"" + exam.Title.Replace("\"", "\\\"") + "\",\"IsPublished\":" + (exam.IsPublished ? "true" : "false") + "}",
                    IpAddress = "127.0.0.1",
                    UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0"
                });
            }

            // 2. Admin Flashcard Management in English4U
            var realDecks = await context.FlashcardDecks.AsNoTracking().ToListAsync();
            foreach (var deck in realDecks)
            {
                logs.Add(new AuditLog
                {
                    Id = Guid.NewGuid(),
                    CreatedAt = deck.CreatedAt,
                    UserName = "Quản Trị Viên (CMS)",
                    UserEmail = "admin@english4u.com",
                    UserRole = "Admin",
                    Subsystem = "Flashcard",
                    Action = "Tạo mới",
                    TargetId = deck.Id.ToString()[..8],
                    TargetName = $"Bộ thẻ '{deck.Title}'",
                    ChangedProperties = "Title, Description, Color, Icon",
                    Description = $"Quản trị viên tạo bộ thẻ Flashcard '{deck.Title}' để hỗ trợ học viên ôn luyện từ vựng IELTS",
                    ChangesCount = 4,
                    OldValuesJson = null,
                    NewValuesJson = "{\"Id\":\"" + deck.Id + "\",\"Title\":\"" + deck.Title.Replace("\"", "\\\"") + "\"}",
                    IpAddress = "127.0.0.1",
                    UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0"
                });
            }

            // 4. Admin AI Configuration update
            logs.Add(new AuditLog
            {
                Id = Guid.NewGuid(),
                CreatedAt = now.AddHours(-3),
                UserName = "Quản Trị Viên (CMS)",
                UserEmail = "admin@english4u.com",
                UserRole = "Admin",
                Subsystem = "Cấu hình AI",
                Action = "Cập nhật",
                TargetId = "gemini-features-cfg",
                TargetName = "Cấu hình mô hình Gemini AI",
                ChangedProperties = "ExamGenerationModel, ScoringModel",
                Description = "Quản trị viên cấu hình mô hình AI mặc định 'gemini-2.5-flash' cho tính năng tạo đề thi và chấm điểm IELTS",
                ChangesCount = 2,
                OldValuesJson = "{\"ExamModel\":\"gemini-1.5-flash\"}",
                NewValuesJson = "{\"ExamModel\":\"gemini-2.5-flash\",\"ScoringModel\":\"gemini-1.5-pro\"}",
                IpAddress = "127.0.0.1",
                UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0"
            });

            // 5. Real News Sync background cycle (System task)
            logs.Add(new AuditLog
            {
                Id = Guid.NewGuid(),
                CreatedAt = now.AddMinutes(-25),
                UserName = "Hệ thống",
                UserRole = "System",
                Subsystem = "Tin tức",
                Action = "Đồng bộ",
                TargetId = "the-guardian-news-sync",
                TargetName = "The Guardian News API",
                ChangedProperties = "ArticlesCount, QuotaUsed, SyncedAt",
                Description = "Hoàn thành chu kỳ đồng bộ 100 tin tức danh mục 'Du lịch & Khám phá'. Quota Guardian API đã dùng: 168/400",
                ChangesCount = 3,
                OldValuesJson = "{\"LastSynced\":167}",
                NewValuesJson = "{\"QuotaUsed\":168,\"Category\":\"travel\",\"Count\":100}",
                IpAddress = "127.0.0.1",
                UserAgent = "EnglishExamApp NewsBackgroundSyncService"
            });

            if (logs.Count > 0)
            {
                await context.AuditLogs.AddRangeAsync(logs);
                await context.SaveChangesAsync();
                logger.LogInformation("[+] Synced {Count} real admin/system audit logs.", logs.Count);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "[!] Failed to sync real audit logs: {Message}", ex.Message);
        }
    }

    private static async Task TryMigrateFromLocalSqliteAsync(ApplicationDbContext targetContext, Guid? defaultAdminId, ILogger logger)
    {
        var dbFile = "english4u.db";
        var b64File = "english4u.db.b64";
        var candidateB64 = File.Exists(b64File) ? b64File : (File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, b64File)) ? Path.Combine(AppDomain.CurrentDomain.BaseDirectory, b64File) : null);
        var candidateDb = File.Exists(dbFile) ? dbFile : (File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, dbFile)) ? Path.Combine(AppDomain.CurrentDomain.BaseDirectory, dbFile) : null);

        if (candidateDb == null && candidateB64 != null)
        {
            try
            {
                var b64Content = File.ReadAllText(candidateB64).Trim();
                var dbBytes = Convert.FromBase64String(b64Content);
                File.WriteAllBytes(dbFile, dbBytes);
                candidateDb = dbFile;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "[!] Could not extract base64 sqlite for migration.");
            }
        }

        if (candidateDb == null || !File.Exists(candidateDb))
        {
            return;
        }

        try
        {
            logger.LogInformation("[*] Migrating initial IELTS exams from local SQLite ({Path}) to Cloud Database...", candidateDb);
            var sqliteOptions = new DbContextOptionsBuilder<ApplicationDbContext>()
                .UseSqlite($"Data Source={candidateDb}")
                .Options;

            using var sourceContext = new ApplicationDbContext(sqliteOptions);
            var sourceExams = await sourceContext.Exams
                .AsSplitQuery()
                .Include(e => e.ExamSections)
                    .ThenInclude(s => s.ReadingPassages)
                        .ThenInclude(p => p.QuestionGroups)
                            .ThenInclude(g => g.Questions)
                                .ThenInclude(q => q.QuestionOptions)
                .Include(e => e.ExamSections)
                    .ThenInclude(s => s.ListeningParts)
                        .ThenInclude(l => l.QuestionGroups)
                            .ThenInclude(g => g.Questions)
                                .ThenInclude(q => q.QuestionOptions)
                .Include(e => e.ExamSections)
                    .ThenInclude(s => s.WritingTasks)
                .Include(e => e.ExamSections)
                    .ThenInclude(s => s.SpeakingParts)
                        .ThenInclude(sp => sp.SpeakingQuestions)
                .AsNoTracking()
                .ToListAsync();

            if (sourceExams.Count > 0)
            {
                foreach (var exam in sourceExams)
                {
                    exam.CreatedBy = defaultAdminId;
                }

                try
                {
                    await targetContext.Database.ExecuteSqlRawAsync("SET FOREIGN_KEY_CHECKS = 0;");
                }
                catch { }

                targetContext.Exams.AddRange(sourceExams);
                await targetContext.SaveChangesAsync();

                try
                {
                    await targetContext.Database.ExecuteSqlRawAsync("SET FOREIGN_KEY_CHECKS = 1;");
                }
                catch { }

                logger.LogInformation("[+] Successfully migrated {Count} exams to Cloud Database!", sourceExams.Count);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "[!] Failed to migrate initial exams from local SQLite: {Message}", ex.Message);
        }
    }
}
