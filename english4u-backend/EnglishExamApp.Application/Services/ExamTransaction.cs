using System.Data;
using EnglishExamApp.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EnglishExamApp.Application.Services;

internal static class ExamTransaction
{
    private static bool IsMySql(IApplicationDbContext context) =>
        context.Database.ProviderName == "Pomelo.EntityFrameworkCore.MySql";

    public static async Task<IDbContextTransaction> BeginAsync(
        IApplicationDbContext context, Guid examId, CancellationToken cancellationToken)
    {
        var groupId = IsMySql(context)
            ? await context.Exams.Where(e => e.Id == examId)
                .Select(e => e.ExamGroupId ?? e.Id).SingleOrDefaultAsync(cancellationToken)
            : examId;
        return await BeginForGroupAsync(context, groupId, cancellationToken);
    }

    public static async Task<IDbContextTransaction> BeginForGroupAsync(
        IApplicationDbContext context, Guid groupId, CancellationToken cancellationToken)
    {
        if (!IsMySql(context))
            return await context.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);

        // All versions retain the original exam row. Lock it before reading the
        // current version or attempts. After waiting, TiDB must see the winner's
        // commit rather than the snapshot from the start of this transaction.
        var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        try
        {
            await context.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT id FROM exams WHERE id = {groupId} FOR UPDATE", cancellationToken);
            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }
}
