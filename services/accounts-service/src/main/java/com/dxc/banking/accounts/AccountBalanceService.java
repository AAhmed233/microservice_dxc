package com.dxc.banking.accounts;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
public class AccountBalanceService {

    private static final Logger log = LoggerFactory.getLogger(AccountBalanceService.class);

    private final AccountRepository accountRepository;
    private final ProcessedPaymentEventRepository processedPaymentEventRepository;
    private final PaymentFailedEventPublisher paymentFailedEventPublisher;

    public AccountBalanceService(AccountRepository accountRepository,
                                  ProcessedPaymentEventRepository processedPaymentEventRepository,
                                  PaymentFailedEventPublisher paymentFailedEventPublisher) {
        this.accountRepository = accountRepository;
        this.processedPaymentEventRepository = processedPaymentEventRepository;
        this.paymentFailedEventPublisher = paymentFailedEventPublisher;
    }

    @Transactional
    public void applyPayment(Long paymentId, Long fromAccountId, Long toAccountId, BigDecimal amount) {
        if (processedPaymentEventRepository.existsById(paymentId)) {
            log.warn("Payment {} already applied, ignoring duplicate delivery", paymentId);
            return;
        }

        // Verrouillage dans un ordre CONSTANT (id croissant), jamais dans l'ordre
        // from/to : sans cela, deux virements concurrents en sens opposes entre les
        // 2 memes comptes (A->B et B->A) pourraient se verrouiller l'un l'autre en
        // sens inverse et provoquer un interblocage (deadlock) en base.
        Long firstId = fromAccountId < toAccountId ? fromAccountId : toAccountId;
        Long secondId = fromAccountId < toAccountId ? toAccountId : fromAccountId;
        Account first = accountRepository.findByIdForUpdate(firstId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown account: " + firstId));
        Account second = accountRepository.findByIdForUpdate(secondId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown account: " + secondId));
        Account from = firstId.equals(fromAccountId) ? first : second;
        Account to = firstId.equals(fromAccountId) ? second : first;

        // 🔒 Verification d'autorite : le seul controle de solde qui existait avant
        // ce correctif vivait cote n8n (contournable par un appel direct a l'API).
        // Sous verrou, cette lecture est fiable : aucun autre virement concurrent
        // ne peut modifier ce solde entre cette comparaison et le debit ci-dessous.
        if (from.getBalance().compareTo(amount) < 0) {
            log.error("Payment {} REJETE pour solde insuffisant : compte {} solde={} montant={}.",
                    paymentId, fromAccountId, from.getBalance(), amount);
            processedPaymentEventRepository.save(new ProcessedPaymentEvent(paymentId));
            paymentFailedEventPublisher.publishPaymentFailed(paymentId, "INSUFFICIENT_FUNDS");
            return;
        }

        from.debit(amount);
        to.credit(amount);

        accountRepository.save(from);
        accountRepository.save(to);
        processedPaymentEventRepository.save(new ProcessedPaymentEvent(paymentId));
    }
}
