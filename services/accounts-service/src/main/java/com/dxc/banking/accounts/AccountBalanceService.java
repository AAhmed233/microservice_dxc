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

    public AccountBalanceService(AccountRepository accountRepository,
                                  ProcessedPaymentEventRepository processedPaymentEventRepository) {
        this.accountRepository = accountRepository;
        this.processedPaymentEventRepository = processedPaymentEventRepository;
    }

    @Transactional
    public void applyPayment(Long paymentId, Long fromAccountId, Long toAccountId, BigDecimal amount) {
        if (processedPaymentEventRepository.existsById(paymentId)) {
            log.warn("Payment {} already applied, ignoring duplicate delivery", paymentId);
            return;
        }

        Account from = accountRepository.findById(fromAccountId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown account: " + fromAccountId));
        Account to = accountRepository.findById(toAccountId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown account: " + toAccountId));

        from.debit(amount);
        to.credit(amount);

        accountRepository.save(from);
        accountRepository.save(to);
        processedPaymentEventRepository.save(new ProcessedPaymentEvent(paymentId));
    }
}
