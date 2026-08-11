package com.dxc.banking.accounts;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class PaymentEventListener {

    private static final Logger log = LoggerFactory.getLogger(PaymentEventListener.class);

    private final AccountBalanceService accountBalanceService;

    public PaymentEventListener(AccountBalanceService accountBalanceService) {
        this.accountBalanceService = accountBalanceService;
    }

    @RabbitListener(queues = "${payments.queue}")
    public void onPaymentCreated(PaymentCreatedEvent event) {
        log.info("Received payment.created event: {}", event);
        accountBalanceService.applyPayment(event.paymentId(), event.fromAccountId(), event.toAccountId(), event.amount());
    }
}
